from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity, get_jwt
from backend.models.thesis import Thesis
from backend.models.student import Student
from backend.models.user import User
from backend.models.teacher import Teacher
from backend.models.jury import Jury
from backend.services.thesis_service import ThesisService
from backend.services.business_days_service import BusinessDaysService
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import (
    CATEGORY_EXTRA_ROLE,
    PRINCIPAL_JURY_ROLES,
    ROLE_ESTUDIANTE,
    ROLE_SECRETARIA,
    TEACHER_CATEGORY_AUDITOR,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_PRINCIPAL,
    THESIS_MIN_JURIES,
)
from backend.services.teacher_service import TeacherService, category_label
from backend.utils.validators import sanitize_string, get_extension
from backend.utils.access_control import (
    can_access_thesis,
    can_access_thesis_id,
    get_student_by_user,
    user_is_staff,
)
from backend.extensions import db

thesis_bp = Blueprint('thesis_bp', __name__)

# Estados de tesis en los que el expediente ya no tiene plazo de revisión.
CLOSED_THESIS_STATUSES = ("APROBADO", "RECHAZADO")

# Un expediente en este estado ya tiene el documento enviado por el estudiante
# (Secretaría ya no necesita volver a subirlo: solo designa la terna).
AUTHORIZED_THESIS_STATUS = "REGISTRADO"

# Tipos de documento que representan la tesis enviada por el estudiante.
THESIS_DOCUMENT_TYPES = ("PDF_TESIS", "WORD_TESIS")


def _is_truthy(value):
    """Interpreta banderas booleanas enviadas como JSON (true, "1", "true", ...)."""
    if isinstance(value, bool):
        return value
    return str(value or "").strip().lower() in ("1", "true", "yes", "si", "sí")


def _is_thesis_closed(thesis):
    """True si la tesis ya fue revisada/dictaminada y por tanto no tiene plazo."""
    return (thesis.status or "").upper() in CLOSED_THESIS_STATUSES


def _thesis_traffic_light(thesis):
    """Semáforo del plazo de revisión; None si la tesis ya está dictaminada."""
    if _is_thesis_closed(thesis):
        return None
    for jury in thesis.juries:
        evaluation = jury.evaluations[0] if jury.evaluations else None
        if evaluation and evaluation.due_date:
            return BusinessDaysService.get_traffic_light_status(evaluation.due_date.date())
    return None

@thesis_bp.route('/', methods=['GET'])
@token_required
def list_theses():
    role = get_request_role()
    user = get_request_user()
    query = Thesis.query

    teacher = None
    if role == ROLE_ESTUDIANTE:
        query = query.join(Student).filter(Student.user_id == user.id)
    elif role == 'DOCENTE':
        teacher = get_teacher_for(user.id)
        if not teacher:
            return jsonify([]), 200

        from sqlalchemy import or_
        advisor_clauses = []
        if teacher.user:
            t_full = f"{teacher.user.first_name} {teacher.user.last_name}".strip()
            advisor_clauses.append(Thesis.advisor_name.ilike(f"%{t_full}%"))
            for name_part in (teacher.user.last_name or '').split():
                if len(name_part) > 2:
                    advisor_clauses.append(Thesis.advisor_name.ilike(f"%{name_part}%"))
            for name_part in (teacher.user.first_name or '').split():
                if len(name_part) > 3:
                    advisor_clauses.append(Thesis.advisor_name.ilike(f"%{name_part}%"))

        query = query.outerjoin(Jury, Jury.thesis_id == Thesis.id).filter(
            or_(
                Jury.teacher_id == teacher.id,
                *advisor_clauses
            )
        ).distinct()

    theses = query.order_by(Thesis.submission_date.desc()).all()
    result = []
    for t in theses:
        author_name = "N/A"
        if t.author and t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

        my_role = None
        my_eval_status = None
        if role == 'DOCENTE' and teacher:
            for j in t.juries:
                if j.teacher_id == teacher.id:
                    my_role = j.role
                    if j.evaluations:
                        my_eval_status = j.evaluations[0].status
                    break
            if not my_role and t.advisor_name:
                my_role = "DOCENTE ASESOR"

        traffic_light = _thesis_traffic_light(t)

        result.append({
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "author": author_name,
            "advisor_name": t.advisor_name,
            "expediente_code": t.expediente_code or f"EXP-{t.submission_date.year if t.submission_date else ''}-{str(t.id).zfill(3)}",
            "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
            "traffic_light": traffic_light,
            "my_role": my_role,
            "my_evaluation_status": my_eval_status
        })
    return jsonify(result), 200

def get_teacher_for(user_id):
    return Teacher.query.filter_by(user_id=user_id).first()

@thesis_bp.route('/<int:thesis_id>', methods=['GET'])
@token_required
def get_thesis(thesis_id):
    t = Thesis.query.get(thesis_id)
    if not t:
        return jsonify({"error": "Tesis no encontrada"}), 404
    if not can_access_thesis(get_request_user(), get_request_role(), t):
        return jsonify({"error": "No tiene permiso para ver esta tesis"}), 403

    juries_data = []
    for j in t.juries:
        teacher_name = "N/A"
        teacher = getattr(j, 'teacher', None) or Teacher.query.get(j.teacher_id)
        if teacher and teacher.user:
            teacher_name = f"{teacher.user.first_name} {teacher.user.last_name}"
        eval_status = j.evaluations[0].status if j.evaluations else "PENDIENTE"
        juries_data.append({
            "jury_id": j.id,
            "role": j.role,
            "teacher_name": teacher_name,
            "status": j.status,
            "evaluation_status": eval_status
        })

    author_name = "N/A"
    student_code = "N/A"
    if t.author:
        student_code = t.author.student_code
        if t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

    from backend.services.document_service import DocumentService
    documents_data = []
    for d in t.documents:  # noqa: E741
        documents_data.append({
            "id": d.id,
            "file_name": d.name,
            "file_path": (d.file_path or '').replace('\\', '/').split('/')[-1],
            "type": d.type,
            "extension": get_extension(d.file_path),
            "mime_type": DocumentService.get_mimetype(d.file_path),
            "is_office": DocumentService.is_office_file(d.file_path),
            "is_folder": DocumentService.is_zip_file(d.file_path),
            "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else None
        })

    traffic_light = _thesis_traffic_light(t)
    return jsonify({
        "id": t.id,
        "title": t.title,
        "status": t.status,
        "author": author_name,
        "student_code": student_code,
        "advisor_name": t.advisor_name or (t.author.advisor_name if t.author and hasattr(t.author, 'advisor_name') else None),
        "expediente_code": t.expediente_code or f"EXP-{t.submission_date.year if t.submission_date else ''}-{str(t.id).zfill(3)}",
        "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
        "traffic_light": traffic_light,
        "juries": juries_data,
        "documents": documents_data,
        "has_official_pdf": any(doc.type == 'PDF_TESIS' for doc in t.documents),
        "has_similarity_report": any(doc.type == 'INFORME_SIMILITUD' for doc in t.documents)
    }), 200

@thesis_bp.route('/<int:thesis_id>/assign-jury', methods=['POST'])
@role_required(ROLE_SECRETARIA)
def assign_jury(thesis_id):
    data = request.get_json() or {}
    juries_list = data.get('juries')

    if not juries_list:
        # Compatibilidad con formato anterior de 3 jurados
        p = data.get('president_id')
        s = data.get('secretary_id')
        v = data.get('vocal_id')
        juries_list = []
        if p:
            juries_list.append({"teacher_id": int(p), "role": "PRESIDENTE"})
        if s:
            juries_list.append({"teacher_id": int(s), "role": "SECRETARIO"})
        if v:
            juries_list.append({"teacher_id": int(v), "role": "VOCAL"})

    if not juries_list or len(juries_list) == 0:
        return jsonify({"error": "Debe asignar al menos un docente o miembro del jurado"}), 400

    # ── Reglas de negocio de la terna ────────────────────────────────────────
    # 3 roles obligatorios: PRESIDENTE, SECRETARIO y VOCAL (docentes PRINCIPAL).
    # 2 roles complementarios: ASESOR (auxiliar) y AUDITOR, elegidos al azar.
    REQUIRED_ROLES = set(PRINCIPAL_JURY_ROLES)
    MAX_JURIES = THESIS_MIN_JURIES
    REQUIRED_EXTRA_ROLES = set(CATEGORY_EXTRA_ROLE.values())

    assigned_roles = [(item.get('role') or 'JURADO').upper() for item in juries_list]
    missing = REQUIRED_ROLES - set(assigned_roles)
    if missing:
        return jsonify({
            "error": (
                "Faltan roles obligatorios en la terna: "
                + ", ".join(sorted(missing))
                + ". La terna exige Presidente, Secretario y Vocal."
            )
        }), 400

    # Regla UNHEVAL: la terna siempre incluye 1 auxiliar y 1 auditor.
    missing_extras = REQUIRED_EXTRA_ROLES - set(assigned_roles)
    if missing_extras:
        return jsonify({
            "error": (
                "La terna debe incluir un docente AUXILIAR (rol ASESOR) y un docente "
                "AUDITOR (rol AUDITOR), elegidos al azar. Falta: "
                + ", ".join(sorted(missing_extras))
            )
        }), 400

    if len(juries_list) > MAX_JURIES:
        return jsonify({
            "error": f"La terna admite como máximo {MAX_JURIES} jurados (3 principales + 1 auxiliar + 1 auditor)"
        }), 400

    if len(juries_list) < THESIS_MIN_JURIES:
        return jsonify({
            "error": f"La terna debe tener {THESIS_MIN_JURIES} jurados como mínimo"
        }), 400

    teacher_ids = [int(item['teacher_id']) for item in juries_list if item.get('teacher_id')]
    if not teacher_ids:
        return jsonify({"error": "Debe seleccionar los docentes para la asignación"}), 400

    # ── Coherencia categoria <-> rol de terna ────────────────────────────────
    teachers_by_id = {
        t.id: t for t in Teacher.query.filter(Teacher.id.in_(teacher_ids)).all()
    }
    for item in juries_list:
        try:
            teacher = teachers_by_id.get(int(item.get('teacher_id')))
        except (TypeError, ValueError):
            teacher = None
        if not teacher:
            continue
        role_name = (item.get('role') or 'JURADO').upper()
        category = TeacherService.category_of(teacher)
        if role_name == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUXILIAR] and category != TEACHER_CATEGORY_AUXILIAR:
            return jsonify({
                "error": f"El rol ASESOR corresponde a un docente AUXILIAR; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400
        if role_name == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUDITOR] and category != TEACHER_CATEGORY_AUDITOR:
            return jsonify({
                "error": f"El rol AUDITOR corresponde a un docente AUDITOR; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400
        if role_name in PRINCIPAL_JURY_ROLES and category != TEACHER_CATEGORY_PRINCIPAL:
            return jsonify({
                "error": f"El rol {role_name} debe recaer en un docente PRINCIPAL; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400

    # Ningún docente puede ocupar dos roles en la misma terna
    if len(set(teacher_ids)) != len(teacher_ids):
        return jsonify({"error": "Ningún docente puede ocupar dos roles en la misma terna"}), 400

    existing_teachers = Teacher.query.filter(Teacher.id.in_(teacher_ids)).all()
    existing_ids = {t.id for t in existing_teachers}
    for tid in teacher_ids:
        if tid not in existing_ids:
            return jsonify({"error": f"El docente con ID {tid} no existe"}), 404

    requester_role = get_request_role()
    solo_jurados = _is_truthy(data.get('solo_jurados'))

    thesis = Thesis.query.get(thesis_id)
    if not thesis:
        return jsonify({"error": "Expediente no encontrado"}), 404

    # Modo "solo_jurados": el documento ya lo envió el estudiante en su solicitud,
    # por lo que Secretaría únicamente designa la terna (no vuelve a subir el PDF).
    if solo_jurados or thesis.status == AUTHORIZED_THESIS_STATUS:
        if requester_role == ROLE_ESTUDIANTE:
            return jsonify({"error": "Solo Secretaría puede asignar la terna de jurados"}), 403
        if not any(d.type in THESIS_DOCUMENT_TYPES for d in thesis.documents):
            return jsonify({
                "error": "El expediente no tiene el documento de tesis enviado por el estudiante."
            }), 400

    if thesis.juries and len(thesis.juries) > 0:
        return jsonify({"error": "La tesis ya tiene jurados asignados"}), 409

    assigned = ThesisService.assign_juries(thesis_id=thesis_id, juries_list=juries_list)
    AuditService.log(f"Asignación de {len(assigned)} jurados a tesis ID {thesis_id}", entity_type="THESIS", entity_id=thesis_id)

    return jsonify({
        "message": f"Se asignaron {len(assigned)} jurados exitosamente con plazo de 15 días hábiles",
        "count": len(assigned)
    }), 200

@thesis_bp.route('/', methods=['POST'])
@role_required(ROLE_ESTUDIANTE, ROLE_SECRETARIA)
def create_thesis():
    data = request.get_json() or {}
    title = data.get('title')
    student_code = data.get('student_code')
    advisor_name = sanitize_string(data.get('advisor_name', ''))
    expediente_code = sanitize_string(data.get('expediente_code', ''))

    if not title or not student_code:
        return jsonify({"error": "Faltan datos obligatorios (título, código de estudiante)"}), 400

    if request_user_is_secretaria_or_admin():
        student = Student.query.filter_by(student_code=student_code).first()
        if not student:
            return jsonify({"error": "Estudiante no encontrado en la base de datos"}), 404
    else:
        student = Student.query.filter_by(user_id=get_jwt_identity()).first()
        if not student:
            return jsonify({"error": "Estudiante no encontrado en la base de datos"}), 404
        if student_code and student_code != student.student_code:
            other = Student.query.filter_by(student_code=student_code).first()
            if other and other.id != student.id:
                return jsonify({"error": "No puede registrar una tesis para otro estudiante"}), 403

    new_thesis = Thesis(
        title=title,
        student_id=student.id,
        status="REGISTRADO",
        advisor_name=advisor_name or None,
        expediente_code=expediente_code or None
    )
    db.session.add(new_thesis)
    db.session.commit()

    AuditService.log(f"Tesis registrada: {title[:30]}...", entity_type="THESIS", entity_id=new_thesis.id)
    return jsonify({"message": "Tesis registrada exitosamente", "id": new_thesis.id}), 201


@thesis_bp.route('/<int:thesis_id>', methods=['PUT'])
@role_required(ROLE_SECRETARIA, 'ADMINISTRADOR')
def update_thesis(thesis_id):
    # Completa los datos del expediente (docente asesor y número de expediente).""
    thesis = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}

    if 'advisor_name' in data:
        thesis.advisor_name = sanitize_string(data.get('advisor_name')) or None
    if 'expediente_code' in data:
        thesis.expediente_code = sanitize_string(data.get('expediente_code')) or None
    if data.get('title'):
        thesis.title = sanitize_string(data.get('title'))

    db.session.commit()
    AuditService.log(f"Expediente ID {thesis_id} actualizado", entity_type="THESIS", entity_id=thesis_id)

    return jsonify({
        "message": "Expediente actualizado exitosamente",
        "id": thesis.id,
        "advisor_name": thesis.advisor_name,
        "expediente_code": thesis.expediente_code
    }), 200

def request_user_is_secretaria_or_admin():
    return user_is_staff(get_request_role())


@thesis_bp.route('/history', methods=['GET'])
@token_required
def get_my_history():
    """Historial del estudiante autenticado: todas sus solicitudes, revisiones y observaciones."""
    from backend.services.student_history_service import StudentHistoryService

    role = get_request_role()
    if role != ROLE_ESTUDIANTE:
        return jsonify({"error": "Este historial es exclusivo del rol ESTUDIANTE"}), 403

    history = StudentHistoryService.get_history_for_student(get_request_user().id)
    if history is None:
        return jsonify({"error": "El usuario autenticado no tiene perfil de estudiante"}), 404
    return jsonify(history), 200


@thesis_bp.route('/student/<int:student_id>/history', methods=['GET'])
@token_required
def get_student_history(student_id):
    """Historial de un estudiante concreto (estudiante dueño o Secretaría/Admin)."""
    from backend.services.student_history_service import StudentHistoryService

    user = get_request_user()
    role = get_request_role()
    if not StudentHistoryService.can_view(user, role, student_id):
        return jsonify({"error": "No tiene permiso para ver el historial de este estudiante"}), 403

    student = Student.query.get(student_id)
    if not student:
        return jsonify({"error": "Estudiante no encontrado"}), 404

    history = StudentHistoryService.get_history_for_student(student.user_id)
    if history is None:
        return jsonify({"error": "El estudiante no tiene perfil válido"}), 404
    return jsonify(history), 200
