from flask import Blueprint, request, jsonify
from backend.models.user import User
from backend.models.role import Role
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.thesis_member import ThesisMember
from backend.models.thesis_meeting import ThesisMeeting
from backend.models.document import Document
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.observation import Observation
from backend.models.dictamen import Dictamen
from backend.models.notification import Notification
from backend.models.audit_log import AuditLog
from backend.models.ai_prediction import AIPrediction
from backend.models.thesis_stage import ThesisStage, StageObservation, StageEvent
from backend.models.stage_step import StageStep
from backend.models.message import Message
from backend.models.system_setting import SystemSetting
from backend.services.audit_service import AuditService
from backend.services import login_guard
from backend.services.teacher_service import normalize_category
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import (
    ROLE_JURADO,
    ROLE_TESISTA,
    ROLES_LIST,
    canonical_role_name,
)
from backend.utils.validators import validate_unheval_email
from backend.extensions import db
import logging

logger = logging.getLogger(__name__)
user_bp = Blueprint('user_bp', __name__)

MIN_PASSWORD_LENGTH = 8


def _role_name(role_id):
    role = Role.query.get(role_id)
    return canonical_role_name(role.name) if role else "N/A"


def _serialize_user(u):
    """Vista administrativa completa (incluye estado de bloqueo y seguridad).

    Solo se expone a ADMINISTRADOR: contiene datos de credenciales
    (intentos fallidos, suspensión, ventana de bloqueo).
    """
    from backend.services import login_guard

    locked = login_guard.is_locked(u)
    return {
        "id": u.id,
        "email": u.email,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "role_id": u.role_id,
        "role": _role_name(u.role_id),
        "is_active": u.is_active,
        "failed_attempts": u.failed_attempts or 0,
        "locked_until": u.locked_until.isoformat() if u.locked_until else None,
        "locked": locked,
        "retry_after": login_guard.retry_after_seconds(u) if locked else 0,
        "suspended": u.suspended_at is not None,
        "created_at": u.created_at.strftime("%Y-%m-%d %H:%M") if u.created_at else None
    }


def _serialize_operational_user(u):
    """Vista operativa acotada: sin credenciales, bloqueos ni reintentos."""
    return {
        "id": u.id,
        "email": u.email,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "name": f"{u.first_name} {u.last_name}".strip(),
        "role": _role_name(u.role_id),
        "is_active": bool(u.is_active),
    }


def _validate_password(password: str):
    if not password or len(password) < MIN_PASSWORD_LENGTH:
        return f"La contraseña debe tener al menos {MIN_PASSWORD_LENGTH} caracteres."
    return None


def _validate_email(email: str):
    # Cuenta seed del sistema local puede no cumplir dominio si se usa en demo
    clean = (email or '').strip().lower()
    if not clean or '@' not in clean:
        return "El correo electrónico no es válido."
    return None


def _sync_profile(user, data, role_name):
    # Crea o completa el perfil (Student / Teacher) según el rol del usuario."
    role_name = canonical_role_name(role_name)
    if role_name == ROLE_TESISTA:
        student = Student.query.filter_by(user_id=user.id).first()
        if not student:
            student = Student(user_id=user.id)
            db.session.add(student)
        student.student_code = (data.get('student_code') or student.student_code or f"EST-{user.id:06d}").strip()
        student.faculty = (data.get('faculty') or student.faculty or 'Facultad de Ingeniería Industrial y de Sistemas').strip()
        student.school = (data.get('school') or student.school or 'Ingeniería de Sistemas').strip()
    elif role_name == ROLE_JURADO:
        teacher = Teacher.query.filter_by(user_id=user.id).first()
        if not teacher:
            teacher = Teacher(user_id=user.id)
            db.session.add(teacher)
        teacher.teacher_code = (data.get('teacher_code') or teacher.teacher_code or f"DOC-{user.id:04d}").strip()
        teacher.department = (data.get('department') or teacher.department or 'Ingeniería de Sistemas').strip()
        teacher.academic_degree = (data.get('academic_degree') or teacher.academic_degree or None)
        # Categoría del jurado (PRINCIPAL / AUXILIAR / AUDITOR): define su rol en la terna.
        if 'category' in data:
            teacher.category = normalize_category(data.get('category'))


@user_bp.route('/', methods=['GET'])
@role_required('ADMINISTRADOR')
def list_users():
    # Solo ADMINISTRADOR: incluye estado de bloqueo, suspensión y reintentos.
    # Secretaría usa /users/students y /users/teachers (vista operativa).
    users = User.query.order_by(User.id).all()
    return jsonify([_serialize_user(u) for u in users]), 200


@user_bp.route('/<int:user_id>', methods=['GET'])
@role_required('ADMINISTRADOR')
def get_user(user_id):
    u = User.query.get_or_404(user_id)
    return jsonify(_serialize_user(u)), 200


@user_bp.route('/', methods=['POST'])
@role_required('ADMINISTRADOR')
def create_user():
    data = request.get_json() or {}
    required = ['email', 'password', 'first_name', 'last_name', 'role_id']
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({"error": f"Campos requeridos: {', '.join(missing)}"}), 400

    email_err = _validate_email(data['email'])
    if email_err:
        return jsonify({"error": email_err}), 400

    pwd_err = _validate_password(data['password'])
    if pwd_err:
        return jsonify({"error": pwd_err}), 400

    if User.query.filter_by(email=data['email'].strip().lower()).first():
        return jsonify({"error": "El correo ya está registrado."}), 409

    role = Role.query.get(data['role_id'])
    if not role:
        return jsonify({"error": "El rol indicado no existe."}), 400
    role_name = canonical_role_name(role.name)
    if role_name not in ROLES_LIST:
        return jsonify({"error": f"Rol no permitido: {role.name}"}), 400
    if role_name == ROLE_TESISTA and not data.get('student_code'):
        return jsonify({"error": "El código de tesista es obligatorio."}), 400
    user = User(
        email=data['email'].strip().lower(),
        first_name=data['first_name'].strip(),
        last_name=data['last_name'].strip(),
        role_id=data['role_id']
    )
    user.set_password(data['password'])
    db.session.add(user)

    try:
        # Crear también el perfil correspondiente (Student / Teacher)
        db.session.flush()
        _sync_profile(user, data, role_name)
        # El tesista necesita expediente desde el alta: así entra con la
        # Etapa 1 abierta y las demás bloqueadas hasta completarla.
        if role_name == ROLE_TESISTA:
            from backend.services.stage_flow_service import StageFlowService
            student = Student.query.filter_by(user_id=user.id).first()
            StageFlowService.ensure_thesis_for_student(student)
        db.session.commit()
    except Exception:
        db.session.rollback()
        logger.exception("Error creando usuario")
        return jsonify({"error": "No se pudo crear el usuario. Verifique los datos e inténtelo nuevamente."}), 400
    AuditService.log(f"Creación de usuario {user.email}", user_id=user.id, entity_type="USER", entity_id=user.id)

    return jsonify({"message": "Usuario creado exitosamente", "user_id": user.id}), 201


@user_bp.route('/<int:user_id>', methods=['PUT'])
@role_required('ADMINISTRADOR')
def update_user(user_id):
    user = User.query.get_or_404(user_id)
    data = request.get_json() or {}

    if 'first_name' in data:
        user.first_name = data['first_name'].strip()
    if 'last_name' in data:
        user.last_name = data['last_name'].strip()
    if 'email' in data:
        email_err = _validate_email(data['email'])
        if email_err:
            return jsonify({"error": email_err}), 400
        user.email = data['email'].strip().lower()
    if 'role_id' in data:
        new_role = Role.query.get(data['role_id'])
        if not new_role:
            return jsonify({"error": "El rol indicado no existe."}), 400
        user.role_id = data['role_id']
    if 'is_active' in data:
        user.is_active = bool(data['is_active'])
        if user.is_active:
            # Reactivar limpia el bloqueo y la suspensión por intentos fallidos
            login_guard.unlock(user)
    if 'password' in data and data['password']:
        pwd_err = _validate_password(data['password'])
        if pwd_err:
            return jsonify({"error": pwd_err}), 400
        user.set_password(data['password'])
        # Cambio de contraseña reinicia el contador de intentos fallidos
        login_guard.register_success(user)

    # Actualizar/crear el perfil según el rol vigente
    try:
        _sync_profile(user, data, _role_name(user.role_id))
        db.session.commit()
    except Exception:
        db.session.rollback()
        logger.exception("Error actualizando usuario")
        return jsonify({"error": "No se pudo actualizar el usuario. Verifique los datos."}), 400
    AuditService.log(f"Actualización de usuario ID {user_id}", entity_type="USER", entity_id=user_id)

    return jsonify({"message": "Usuario actualizado exitosamente"}), 200


@user_bp.route('/<int:user_id>', methods=['DELETE'])
@role_required('ADMINISTRADOR')
def deactivate_user(user_id):
    user = User.query.get_or_404(user_id)
    user.is_active = False
    db.session.commit()

    AuditService.log(f"Desactivación de usuario ID {user_id}", entity_type="USER", entity_id=user_id)

    return jsonify({"message": "Usuario desactivado exitosamente"}), 200


def _delete_jury(jury):
    """Elimina una asignaci��n de jurado con sus evaluaciones y observaciones."""
    eval_ids = [e.id for e in Evaluation.query.filter_by(jury_id=jury.id).all()]
    if eval_ids:
        Observation.query.filter(Observation.evaluation_id.in_(eval_ids)).delete(synchronize_session=False)
    Evaluation.query.filter_by(jury_id=jury.id).delete(synchronize_session=False)
    db.session.delete(jury)


def _delete_thesis(thesis_id):
    """Borrado en cascada manual de un expediente (FK sin ON DELETE CASCADE)."""
    # Jurado + evaluaciones + observaciones
    for jury in Jury.query.filter_by(thesis_id=thesis_id).all():
        _delete_jury(jury)
    # Documentos
    Document.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Tesista adicional
    ThesisMember.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Reuniones
    ThesisMeeting.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Dictamen
    Dictamen.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Predicciones IA
    AIPrediction.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Etapas dinamicas + observaciones + eventos + pasos
    stage_ids = [s.id for s in ThesisStage.query.filter_by(thesis_id=thesis_id).all()]
    if stage_ids:
        StageObservation.query.filter(StageObservation.thesis_stage_id.in_(stage_ids)).delete(synchronize_session=False)
        StageEvent.query.filter(StageEvent.thesis_stage_id.in_(stage_ids)).update(
            {'thesis_stage_id': None}, synchronize_session=False)
        Document.query.filter(Document.thesis_stage_id.in_(stage_ids)).update(
            {'thesis_stage_id': None}, synchronize_session=False)
    StageEvent.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    StageStep.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    ThesisStage.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Mensajes vinculados
    Message.query.filter_by(thesis_id=thesis_id).delete(synchronize_session=False)
    # Expediente
    Thesis.query.filter_by(id=thesis_id).delete(synchronize_session=False)


def _delete_user_permanently(user_id):
    """Elimina definitivamente un usuario y sus dependencias. Devuelve (ok, error)."""
    user = User.query.get(user_id)
    if not user:
        return False, "Usuario no encontrado."

    # No permitir auto-eliminacion del administrador que ejecuta la accion
    requester = get_request_user()
    if requester and requester.id == user_id:
        return False, "No puede eliminar su propia cuenta."

    # Notificaciones
    Notification.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    # Mensajes
    Message.query.filter_by(sender_id=user_id).delete(synchronize_session=False)
    Message.query.filter_by(recipient_id=user_id).delete(synchronize_session=False)
    # Auditoria: conservar historico pero sin usuario
    AuditLog.query.filter_by(user_id=user_id).update({'user_id': None}, synchronize_session=False)
    # Referencias nullable a usuario
    ThesisStage.query.filter_by(validated_by_user_id=user_id).update(
        {'validated_by_user_id': None}, synchronize_session=False)
    StageEvent.query.filter_by(actor_user_id=user_id).update(
        {'actor_user_id': None}, synchronize_session=False)
    StageStep.query.filter_by(completed_by_user_id=user_id).update(
        {'completed_by_user_id': None}, synchronize_session=False)
    Thesis.query.filter_by(formal_review_by=user_id).update(
        {'formal_review_by': None}, synchronize_session=False)
    # Observaciones de etapa creadas por el usuario
    StageObservation.query.filter_by(author_user_id=user_id).delete(synchronize_session=False)

    # Perfil de tesista: elimina expedientes propios
    student = Student.query.filter_by(user_id=user_id).first()
    if student:
        # Tesista adicional en expedientes ajenos
        ThesisMember.query.filter_by(student_id=student.id).delete(synchronize_session=False)
        for t in Thesis.query.filter_by(student_id=student.id).all():
            _delete_thesis(t.id)
        db.session.delete(student)

    # Perfil docente: desasigna asesoria y jurado
    teacher = Teacher.query.filter_by(user_id=user_id).first()
    if teacher:
        Thesis.query.filter_by(advisor_teacher_id=teacher.id).update(
            {'advisor_teacher_id': None}, synchronize_session=False)
        for jury in Jury.query.filter_by(teacher_id=teacher.id).all():
            _delete_jury(jury)
        db.session.delete(teacher)

    db.session.delete(user)
    return True, None


@user_bp.route('/<int:user_id>/permanent', methods=['DELETE'])
@role_required('ADMINISTRADOR')
def delete_user_permanent(user_id):
    """Elimina definitivamente un usuario (no solo lo desactiva)."""
    try:
        ok, error = _delete_user_permanently(user_id)
        if not ok:
            status = 404 if error == "Usuario no encontrado." else 400
            return jsonify({"error": error}), status
        db.session.commit()
    except Exception:
        db.session.rollback()
        logger.exception("Error eliminando usuario ID %s", user_id)
        return jsonify({"error": "No se pudo eliminar el usuario. Verifique dependencias."}), 400

    AuditService.log(
        f"Eliminaci��n permanente de usuario ID {user_id}",
        user_id=get_request_user().id if get_request_user() else None,
        entity_type="USER", entity_id=user_id,
    )
    return jsonify({"message": "Usuario eliminado permanentemente"}), 200


@user_bp.route('/settings/accesitarios', methods=['GET'])
@role_required('ADMINISTRADOR')
def get_accesitarios_setting():
    enabled = str(SystemSetting.get('accesitarios_enabled', '0') or '0').strip().lower() in ('1', 'true', 'yes', 'on')
    return jsonify({
        "accesitarios_enabled": enabled,
        "accesitarios_max": 2 if enabled else 1,
    }), 200


@user_bp.route('/settings/accesitarios', methods=['PUT'])
@role_required('ADMINISTRADOR')
def set_accesitarios_setting():
    data = request.get_json() or {}
    enabled = bool(data.get('accesitarios_enabled'))
    SystemSetting.set('accesitarios_enabled', '1' if enabled else '0')
    db.session.commit()
    AuditService.log(
        f"Configuraci��n accesitarios {'habilitada' if enabled else 'deshabilitada'}",
        user_id=get_request_user().id if get_request_user() else None,
        entity_type="SETTINGS", entity_id=None,
    )
    return jsonify({
        "message": "Configuraci��n actualizada",
        "accesitarios_enabled": enabled,
        "accesitarios_max": 2 if enabled else 1,
    }), 200


@user_bp.route('/<int:user_id>/unlock', methods=['POST'])
@role_required('ADMINISTRADOR')
def unlock_user(user_id):
    """
    Desbloquea y/o reactiva una cuenta afectada por la política de
    intentos fallidos (bloqueo temporal o suspensión).
    """
    user = User.query.get_or_404(user_id)
    was_suspended = user.suspended_at is not None
    was_locked = login_guard.is_locked(user)

    login_guard.unlock(user)
    db.session.commit()

    AuditService.log(
        f"{'Reactivación' if was_suspended else 'Desbloqueo'} de usuario "
        f"{user.email} (ID {user_id})",
        user_id=get_request_user().id if get_request_user() else None,
        entity_type="USER",
        entity_id=user_id,
    )

    if was_suspended:
        message = "Cuenta reactivada. El usuario ya puede iniciar sesión."
    elif was_locked:
        message = "Bloqueo eliminado. El usuario ya puede iniciar sesión."
    else:
        message = "Cuenta habilitada. El usuario ya puede iniciar sesión."
    return jsonify({"message": message}), 200


@user_bp.route('/students', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA')
def list_students():
    """Listado acotado de tesistas (vista operativa para Secretaría).

    Solo datos operativos del tesista (código, facultad, escuela, nombre y
    correo). Nada de credenciales, intentos fallidos, bloqueos ni rol.
    """
    students = Student.query.order_by(Student.student_code).all()
    result = []
    for s in students:
        user = User.query.get(s.user_id)
        result.append({
            "id": s.id,
            "student_code": s.student_code,
            "faculty": s.faculty,
            "school": s.school,
            "user_id": s.user_id,
            "name": f"{user.first_name} {user.last_name}" if user else "N/A",
            "email": user.email if user else "",
            "is_active": bool(user.is_active) if user else False,
        })
    return jsonify(result), 200


@user_bp.route('/teachers', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA', 'JURADO')
def list_teachers():
    # Vista operativa del directorio docente: Secretaría la usa para conformar
    # la terna y el docente para consultar categorías. No expone credenciales
    # ni el estado de bloqueo de las cuentas.
    from backend.services.teacher_service import TeacherService, category_label

    teachers = Teacher.query.order_by(Teacher.category, Teacher.teacher_code).all()
    result = []
    for t in teachers:
        user = User.query.get(t.user_id)
        category = TeacherService.category_of(t)
        result.append({
            "id": t.id,
            "teacher_code": t.teacher_code,
            "department": t.department,
            "academic_degree": t.academic_degree,
            "category": category,
            "category_label": category_label(category),
            "user_id": t.user_id,
            "name": f"{user.first_name} {user.last_name}" if user else "N/A"
        })
    return jsonify(result), 200


@user_bp.route('/roles', methods=['GET'])
@role_required('ADMINISTRADOR')
def list_roles():
    roles = Role.query.all()
    return jsonify([{
        "id": r.id,
        "name": canonical_role_name(r.name),
        "description": r.description
    } for r in roles]), 200
