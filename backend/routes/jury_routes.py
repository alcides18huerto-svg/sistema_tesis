from flask import Blueprint, request, jsonify
from datetime import datetime
from backend.models.jury import Jury
from backend.models.teacher import Teacher
from backend.models.user import User
from backend.models.evaluation import Evaluation
from backend.models.thesis import Thesis
from backend.models.role import Role
from backend.models.document import Document
from backend.services.document_service import DocumentService
from backend.services.audit_service import AuditService
from backend.services.business_days_service import BusinessDaysService
from backend.services.thesis_state_machine import ThesisStateMachine
from backend.services.notification_service import NotificationService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.access_control import can_access_thesis, can_manage_jury, is_active_jury
from backend.services.teacher_service import TeacherService, category_label
from backend.services.jury_activation_service import JuryActivationService, JuryActivationError
from backend.extensions import db
from backend.utils.constants import (
    INSTITUTIONAL_JURY_ROLE_NAMES,
    JURY_ACCESITARIO_SLOTS,
    JURY_ROLE_ACCESITARIO,
    ROLE_JURADO,
    TITULAR_JURY_ROLES,
    canonical_role_name,
)

jury_bp = Blueprint('jury_bp', __name__)


def default_due_datetime():
    """Vencimiento normativo (15 días hábiles) cuando no hay plazo heredable."""
    from datetime import datetime as _dt, time as _time
    due = BusinessDaysService.calculate_due_date(_dt.utcnow().date())
    return _dt.combine(due, _time.max)


def _can_view_thesis(user, role, thesis_id):
    thesis = Thesis.query.get(thesis_id)
    return can_access_thesis(user, role, thesis)


@jury_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def get_juries_by_thesis(thesis_id):
    if not _can_view_thesis(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver los jurados de esta tesis"}), 403
    thesis = Thesis.query.get(thesis_id)
    current_stage = (getattr(thesis, 'current_stage', None) or 'PROYECTO') if thesis else 'PROYECTO'
    now = datetime.utcnow()
    juries = Jury.query.filter_by(thesis_id=thesis_id).all()
    has_reserve_accesitario = any(
        (j.role or '').upper() == JURY_ROLE_ACCESITARIO
        and (j.status or '').upper() == 'EN_RESERVA'
        and getattr(j, 'reserve_slot', None) in JURY_ACCESITARIO_SLOTS
        for j in juries
    )
    result = []
    for j in juries:
        teacher = Teacher.query.get(j.teacher_id)
        user = User.query.get(teacher.user_id) if teacher else None
        evaluation = (
            Evaluation.query.filter_by(jury_id=j.id, eval_stage=current_stage).first()
            or Evaluation.query.filter_by(jury_id=j.id).first()
        )
        doc = Document.query.get(j.acceptance_document_id) if getattr(j, 'acceptance_document_id', None) else None
        active = is_active_jury(j)
        is_overdue = bool(
            active and evaluation and evaluation.due_date
            and evaluation.status in ('PENDIENTE', 'EN_CURSO')
            and now > evaluation.due_date
        )
        eff_role = (getattr(j, 'substituted_role', None) or j.role or '').upper()
        can_activate = bool(
            has_reserve_accesitario
            and active
            and eff_role in ('PRESIDENTE', 'SECRETARIO', 'VOCAL')
            and not (evaluation and evaluation.status in ('APROBADO', 'RECHAZADO'))
        ) or bool(
            has_reserve_accesitario
            and (j.status or '').upper() == 'RECHAZADO'
            and eff_role in ('PRESIDENTE', 'SECRETARIO', 'VOCAL')
        )
        result.append({
            "id": j.id,
            "thesis_id": j.thesis_id,
            "teacher_id": j.teacher_id,
            "teacher_name": f"{user.first_name} {user.last_name}" if user else "N/A",
            "role": j.role,
            "effective_role": eff_role,
            "status": j.status,
            "is_active": active,
            "is_overdue": is_overdue,
            "can_activate_accesitario": can_activate,
            "replaces_jury_id": getattr(j, 'replaces_jury_id', None),
            "substituted_role": getattr(j, 'substituted_role', None),
            "reserve_slot": getattr(j, 'reserve_slot', None),
            "activated_at": j.activated_at.strftime("%Y-%m-%d %H:%M") if getattr(j, 'activated_at', None) else None,
            "activation_reason": getattr(j, 'activation_reason', None),
            "assigned_date": j.assigned_date.strftime("%Y-%m-%d %H:%M") if j.assigned_date else None,
            "acceptance_date": j.acceptance_date.strftime("%Y-%m-%d %H:%M") if getattr(j, 'acceptance_date', None) else None,
            "acceptance_document": {
                "id": doc.id,
                "name": doc.name,
                "file_path": (doc.file_path or '').replace('\\', '/').split('/')[-1]
            } if doc else None,
            "evaluation_status": (
                evaluation.status if evaluation
                else ("EN_RESERVA" if (j.status or '').upper() == 'EN_RESERVA' else "PENDIENTE")
            )
        })
    return jsonify(result), 200


@jury_bp.route('/<int:jury_id>', methods=['GET'])
@token_required
def get_jury(jury_id):
    j = Jury.query.get_or_404(jury_id)
    if not _can_view_thesis(get_request_user(), get_request_role(), j.thesis_id):
        return jsonify({"error": "No tiene permiso para ver este jurado"}), 403
    teacher = Teacher.query.get(j.teacher_id)
    user = User.query.get(teacher.user_id) if teacher else None
    evaluation = Evaluation.query.filter_by(jury_id=j.id).first()
    doc = Document.query.get(j.acceptance_document_id) if getattr(j, 'acceptance_document_id', None) else None

    return jsonify({
        "id": j.id,
        "thesis_id": j.thesis_id,
        "teacher_name": f"{user.first_name} {user.last_name}" if user else "N/A",
        "role": j.role,
        "effective_role": j.effective_role,
        "status": j.status,
        "reserve_slot": getattr(j, 'reserve_slot', None),
        "assigned_date": j.assigned_date.strftime("%Y-%m-%d %H:%M") if j.assigned_date else None,
        "acceptance_date": j.acceptance_date.strftime("%Y-%m-%d %H:%M") if getattr(j, 'acceptance_date', None) else None,
        "acceptance_document": {
            "id": doc.id,
            "name": doc.name,
            "file_path": (doc.file_path or '').replace('\\', '/').split('/')[-1]
        } if doc else None,
        "evaluation": {
            "id": evaluation.id,
            "status": evaluation.status,
            "due_date": evaluation.due_date.strftime("%Y-%m-%d %H:%M") if evaluation.due_date else None
        } if evaluation else None
    }), 200


@jury_bp.route('/<int:jury_id>/accept', methods=['POST'])
@role_required('JURADO')
def accept_jury(jury_id):
    j = Jury.query.get_or_404(jury_id)
    if not can_manage_jury(get_request_user(), get_request_role(), j):
        return jsonify({"error": "Solo el jurado asignado puede aceptar esta asignación"}), 403
    if j.status != "ASIGNADO":
        return jsonify({"error": f"La asignación ya fue respondida (estado actual: {j.status})"}), 409
    thesis = Thesis.query.get(j.thesis_id)
    if not thesis or ThesisStateMachine.is_terminal(thesis):
        return jsonify({"error": "El expediente ya está dictaminado; no admite cambios de terna"}), 409

    # La aceptación solo confirma la participación. Los informes PDF firmados
    # se adjuntan por separado al dictaminar cada etapa.

    j.status = "ACEPTADO"
    j.acceptance_date = datetime.utcnow()
    db.session.commit()

    # Notificar al tesista y a secretaría
    if thesis and thesis.author and thesis.author.user_id:
        teacher = Teacher.query.get(j.teacher_id)
        jurado_name = f"{teacher.user.first_name} {teacher.user.last_name}" if teacher and teacher.user else "Un miembro del jurado"
        NotificationService.send(
            thesis.author.user_id,
            f"El jurado {jurado_name} ({j.role}) ha aceptado formalmente la evaluación de su tesis '{thesis.title}'."
        )

    AuditService.log(
        f"Jurado ID {jury_id} aceptó la asignación",
        entity_type="JURY",
        entity_id=jury_id
    )
    return jsonify({
        "message": "Asignación de jurado aceptada formalmente",
        "jury_id": j.id,
        "status": j.status,
        "acceptance_date": j.acceptance_date.strftime("%Y-%m-%d %H:%M"),
    }), 200


@jury_bp.route('/<int:jury_id>/reject', methods=['POST'])
@role_required('JURADO')
def reject_jury(jury_id):
    j = Jury.query.get_or_404(jury_id)
    if not can_manage_jury(get_request_user(), get_request_role(), j):
        return jsonify({"error": "Solo el jurado asignado puede rechazar esta asignación"}), 403
    if j.status != "ASIGNADO":
        return jsonify({"error": f"La asignación ya fue respondida (estado actual: {j.status})"}), 409
    thesis = Thesis.query.get(j.thesis_id)
    if not thesis or ThesisStateMachine.is_terminal(thesis):
        return jsonify({"error": "El expediente ya está dictaminado; no admite cambios de terna"}), 409

    j.status = "RECHAZADO"
    db.session.commit()

    AuditService.log(f"Jurado ID {jury_id} rechazó la asignación", entity_type="JURY", entity_id=jury_id)

    # El cupo rechazado debe volver a Secretaría: se libera la evaluación
    # pendiente de ese jurado para no computar un plazo que nunca iniciará.
    Evaluation.query.filter_by(jury_id=j.id, status="PENDIENTE").delete()
    db.session.commit()

    # Secretaría debe saber que la terna quedó incompleta.
    sec_role = Role.query.filter_by(name="SECRETARIA").first()
    if sec_role:
        for staff in User.query.filter_by(role_id=sec_role.id, is_active=True).all():
            NotificationService.send(
                staff.id,
                f"El jurado rechazó su asignación en el expediente de tesis ID {j.thesis_id}. "
                "Debe designar un reemplazo."
            )

    teacher = Teacher.query.get(j.teacher_id)
    if teacher and teacher.user_id:
        NotificationService.send(
            teacher.user_id,
            "Ha rechazado la asignación como miembro del jurado de evaluación."
        )

    return jsonify({"message": "Asignación de jurado rechazada"}), 200


@jury_bp.route('/available-teachers', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA', 'JURADO')
def get_available_teachers():
    # Solo aparecen cuentas activas con rol institucional JURADO. Así no se
    # puede asignar un docente desactivado o una cuenta de otro perfil.
    teachers = (
        Teacher.query.join(User, Teacher.user_id == User.id)
        .join(Role, User.role_id == Role.id)
        .filter(
            User.is_active.is_(True),
            Role.name.in_(INSTITUTIONAL_JURY_ROLE_NAMES),
        )
        .order_by(Teacher.category, Teacher.teacher_code)
        .all()
    )
    result = []
    for t in teachers:
        user = User.query.get(t.user_id)
        result.append({
            "id": t.id,
            "teacher_code": t.teacher_code,
            "name": f"{user.first_name} {user.last_name}" if user else "N/A",
            "department": t.department,
            "academic_degree": t.academic_degree,
            "category": TeacherService.category_of(t),
            "category_label": category_label(TeacherService.category_of(t))
        })
    return jsonify(result), 200


@jury_bp.route('/<int:jury_id>/reassign', methods=['PUT'])
@role_required('SECRETARIA', 'ADMINISTRADOR')
def reassign_jury(jury_id):
    """Reemplaza un titular que rechazó la asignación, conservando su cargo.

    Mantiene la integridad de la terna: no se borran filas (perdería el rastro)
    sino que el jurado rechazado queda en RECHAZADO y se crea una nueva
    asignación con el reemplazo, heredando la fecha de vencimiento vigente.
    """
    j = Jury.query.get_or_404(jury_id)
    thesis = Thesis.query.get(j.thesis_id)
    if not thesis or ThesisStateMachine.is_terminal(thesis):
        return jsonify({"error": "El expediente ya está dictaminado; no admite cambios de terna"}), 409

    original_role = (j.role or '').upper()
    effective_role = (j.substituted_role or j.role or '').upper()
    if original_role == JURY_ROLE_ACCESITARIO:
        return jsonify({
            "error": "Un accesitario en reserva no se reasigna como titular. "
                     "Use la activación formal de accesitario."
        }), 409
    if effective_role not in TITULAR_JURY_ROLES:
        return jsonify({"error": "Solo se pueden reasignar cargos titulares."}), 409
    if (j.status or '').upper() != 'RECHAZADO':
        return jsonify({
            "error": "La reasignación directa solo aplica a un titular que rechazó la designación. "
                     "Para un incumplimiento use la activación de accesitario."
        }), 409

    data = request.get_json() or {}
    teacher_id = data.get('teacher_id')
    try:
        teacher_id = int(teacher_id)
    except (TypeError, ValueError):
        return jsonify({"error": "teacher_id es requerido"}), 400

    replacement_teacher = Teacher.query.get(teacher_id)
    if replacement_teacher is None:
        return jsonify({"error": "El jurado indicado no existe"}), 404
    replacement_user = replacement_teacher.user or User.query.get(replacement_teacher.user_id)
    replacement_role = Role.query.get(replacement_user.role_id) if replacement_user else None
    if (
        not replacement_user
        or not replacement_user.is_active
        or canonical_role_name(replacement_role.name if replacement_role else None) != ROLE_JURADO
    ):
        return jsonify({"error": "El reemplazo debe ser un jurado activo."}), 400

    current_stage = thesis.current_stage or "PROYECTO"
    current_eval = Evaluation.query.filter_by(
        jury_id=j.id, eval_stage=current_stage).first()
    if current_eval and current_eval.status in ("APROBADO", "OBSERVADO", "RECHAZADO"):
        return jsonify({"error": "El jurado ya emitió su dictamen y no puede reemplazarse"}), 409

    existing_member = Jury.query.filter_by(
        thesis_id=j.thesis_id, teacher_id=teacher_id).first()
    if existing_member:
        if (existing_member.role or '').upper() == JURY_ROLE_ACCESITARIO:
            return jsonify({
                "error": "El docente elegido ya es accesitario de reserva. "
                         "Use 'Dar permiso al accesitario' para habilitarlo con trazabilidad."
            }), 409
        return jsonify({"error": "El jurado elegido ya integra esta terna."}), 409

    # Heredar fecha límite del expediente (el plazo corre desde la asignación
    # original, no se reinicia al cambiar a un miembro de la terna).
    previous_eval = Evaluation.query.filter_by(
        jury_id=j.id, eval_stage=current_stage).first()
    due_date = previous_eval.due_date if previous_eval else None
    replacement_due = (
        due_date if due_date and due_date > datetime.utcnow()
        else default_due_datetime()
    )

    j.status = "RECHAZADO"

    replacement = Jury(
        thesis_id=j.thesis_id,
        teacher_id=teacher_id,
        role=effective_role,
        status="ASIGNADO",
    )
    db.session.add(replacement)
    db.session.flush()

    replacement_eval = Evaluation.query.filter_by(
        jury_id=replacement.id, eval_stage=current_stage).first()
    if replacement_eval:
        replacement_eval.status = "PENDIENTE"
        replacement_eval.completed_date = None
        replacement_eval.start_date = (
            previous_eval.start_date if previous_eval else datetime.utcnow())
        replacement_eval.due_date = replacement_due
    else:
        db.session.add(Evaluation(
            jury_id=replacement.id,
            eval_stage=current_stage,
            status="PENDIENTE",
            start_date=previous_eval.start_date if previous_eval else datetime.utcnow(),
            due_date=replacement_due,
        ))
    db.session.commit()

    if replacement_teacher and replacement_teacher.user_id:
        NotificationService.send(
            replacement_teacher.user_id,
            f"Secretaría lo designó como {replacement.role} para revisar "
            f"la etapa {current_stage} de la tesis '{thesis.title}'."
        )

    AuditService.log(
        f"Jurado ID {jury_id} reemplazado por jurado ID {teacher_id} "
        f"(rol {j.role}) en tesis ID {j.thesis_id}",
        entity_type="JURY",
        entity_id=replacement.id,
    )
    return jsonify({
        "message": "Jurado reemplazado correctamente",
        "jury_id": replacement.id,
        "teacher_id": teacher_id,
    }), 201


@jury_bp.route('/<int:jury_id>/activate-accesitario', methods=['POST'])
@role_required('SECRETARIA', 'ADMINISTRADOR')
def activate_accesitario(jury_id):
    """Da paso a un jurado accesitario en reserva cuando un titular no cumple.

    Habilita al accesitario en el expediente, le asigna el cargo del titular
    incumplido, crea su evaluación activa y le permite cargar/ver los archivos.
    """
    data = request.get_json(silent=True) or {}
    accesitario_jury_id = data.get('accesitario_jury_id')
    reason = data.get('reason')
    try:
        res = JuryActivationService.activate_accesitario(
            titular_jury_id=jury_id,
            accesitario_jury_id=accesitario_jury_id,
            reason=reason,
            actor_user=get_request_user(),
            actor_role=get_request_role(),
        )
        return jsonify(res), 200
    except JuryActivationError as exc:
        return jsonify({"error": exc.message}), exc.status


@jury_bp.route('/committee-suggestion', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA')
def suggest_committee():
    """Sugiere cinco jurados activos sin fijar cargos (no persiste nada).

    Query opcional: ?seed=123 para reproducir la misma propuesta.
    """
    raw_seed = request.args.get('seed')
    seed = None
    if raw_seed is not None:
        try:
            seed = int(raw_seed)
        except (TypeError, ValueError):
            return jsonify({"error": "El parametro seed debe ser numerico"}), 400
    suggestion = TeacherService.propose_committee(seed=seed)
    suggestion["counts"] = TeacherService.count_by_category()
    return jsonify(suggestion), 200
