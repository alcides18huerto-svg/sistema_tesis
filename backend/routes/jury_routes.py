from flask import Blueprint, request, jsonify
from backend.models.jury import Jury
from backend.models.teacher import Teacher
from backend.models.user import User
from backend.models.evaluation import Evaluation
from backend.models.thesis import Thesis
from backend.services.audit_service import AuditService
from backend.services.notification_service import NotificationService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.access_control import can_access_thesis, can_manage_jury
from backend.services.teacher_service import TeacherService, category_label
from backend.extensions import db

jury_bp = Blueprint('jury_bp', __name__)


def _can_view_thesis(user, role, thesis_id):
    thesis = Thesis.query.get(thesis_id)
    return can_access_thesis(user, role, thesis)


@jury_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def get_juries_by_thesis(thesis_id):
    if not _can_view_thesis(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver los jurados de esta tesis"}), 403
    juries = Jury.query.filter_by(thesis_id=thesis_id).all()
    result = []
    for j in juries:
        teacher = Teacher.query.get(j.teacher_id)
        user = User.query.get(teacher.user_id) if teacher else None
        evaluation = Evaluation.query.filter_by(jury_id=j.id).first()
        result.append({
            "id": j.id,
            "thesis_id": j.thesis_id,
            "teacher_id": j.teacher_id,
            "teacher_name": f"{user.first_name} {user.last_name}" if user else "N/A",
            "role": j.role,
            "status": j.status,
            "assigned_date": j.assigned_date.strftime("%Y-%m-%d %H:%M") if j.assigned_date else None,
            "evaluation_status": evaluation.status if evaluation else "PENDIENTE"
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

    return jsonify({
        "id": j.id,
        "thesis_id": j.thesis_id,
        "teacher_name": f"{user.first_name} {user.last_name}" if user else "N/A",
        "role": j.role,
        "status": j.status,
        "assigned_date": j.assigned_date.strftime("%Y-%m-%d %H:%M") if j.assigned_date else None,
        "evaluation": {
            "id": evaluation.id,
            "status": evaluation.status,
            "due_date": evaluation.due_date.strftime("%Y-%m-%d %H:%M") if evaluation.due_date else None
        } if evaluation else None
    }), 200


@jury_bp.route('/<int:jury_id>/accept', methods=['POST'])
@role_required('DOCENTE')
def accept_jury(jury_id):
    j = Jury.query.get_or_404(jury_id)
    if not can_manage_jury(get_request_user(), get_request_role(), j):
        return jsonify({"error": "Solo el docente asignado a este jurado puede aceptar la asignación"}), 403
    j.status = "ACEPTADO"
    db.session.commit()

    AuditService.log(f"Jurado ID {jury_id} aceptó la asignación", entity_type="JURY", entity_id=jury_id)
    return jsonify({"message": "Asignación de jurado aceptada"}), 200


@jury_bp.route('/<int:jury_id>/reject', methods=['POST'])
@role_required('DOCENTE')
def reject_jury(jury_id):
    j = Jury.query.get_or_404(jury_id)
    if not can_manage_jury(get_request_user(), get_request_role(), j):
        return jsonify({"error": "Solo el docente asignado a este jurado puede rechazar la asignación"}), 403
    j.status = "RECHAZADO"
    db.session.commit()

    AuditService.log(f"Jurado ID {jury_id} rechazó la asignación", entity_type="JURY", entity_id=jury_id)

    teacher = Teacher.query.get(j.teacher_id)
    if teacher and teacher.user_id:
        NotificationService.send(
            teacher.user_id,
            "Ha rechazado la asignación como miembro del jurado de evaluación."
        )

    return jsonify({"message": "Asignación de jurado rechazada"}), 200


@jury_bp.route('/available-teachers', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA', 'DOCENTE')
def get_available_teachers():
    # La categoria se incluye para que los selects de la terna se agrupen
    # por PRINCIPAL / AUXILIAR / AUDITOR (regla de conformacion de ternas).
    teachers = Teacher.query.all()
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


@jury_bp.route('/committee-suggestion', methods=['GET'])
@role_required('ADMINISTRADOR', 'SECRETARIA')
def suggest_committee():
    """Propone la terna segun la regla de categorias (no persiste nada).

    - Todos los docentes PRINCIPAL activos integran la terna (siempre revisan).
    - Un docente AUXILIAR y un AUDITOR se eligen al azar.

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
