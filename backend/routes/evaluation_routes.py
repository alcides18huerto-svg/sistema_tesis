from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from backend.services.evaluation_service import EvaluationService
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import ROLE_DOCENTE
from backend.utils.access_control import can_access_evaluation, can_access_thesis_id
from backend.models.jury import Jury
from backend.models.teacher import Teacher
from backend.models.evaluation import Evaluation
from backend.models.thesis import Thesis


def _assigned_teacher_can_edit(evaluation_id):
    evaluation = EvaluationService.get_by_id(evaluation_id)
    if not evaluation:
        return False, "Evaluación no encontrada."
    jury = Jury.query.get(evaluation.jury_id)
    teacher = Teacher.query.get(jury.teacher_id) if jury else None
    if not teacher or str(teacher.user_id) != str(get_jwt_identity()):
        return False, "La evaluación no está asignada a este docente."
    return True, None

evaluation_bp = Blueprint('evaluation_bp', __name__)


@evaluation_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def get_evaluations_by_thesis(thesis_id):
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver las evaluaciones de esta tesis"}), 403
    evaluations = EvaluationService.get_by_thesis(thesis_id)
    result = []
    for e in evaluations:
        result.append({
            "id": e.id,
            "jury_id": e.jury_id,
            "status": e.status,
            "start_date": e.start_date.strftime("%Y-%m-%d %H:%M") if e.start_date else None,
            "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None,
            "completed_date": e.completed_date.strftime("%Y-%m-%d %H:%M") if e.completed_date else None,
            "num_observations": len(e.observations)
        })
    return jsonify(result), 200


@evaluation_bp.route('/<int:evaluation_id>', methods=['GET'])
@token_required
def get_evaluation(evaluation_id):
    e = Evaluation.query.get_or_404(evaluation_id)
    if not can_access_evaluation(get_request_user(), get_request_role(), e):
        return jsonify({"error": "No tiene permiso para ver esta evaluación"}), 403
    return jsonify({
        "id": e.id,
        "jury_id": e.jury_id,
        "status": e.status,
        "start_date": e.start_date.strftime("%Y-%m-%d %H:%M") if e.start_date else None,
        "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None,
        "completed_date": e.completed_date.strftime("%Y-%m-%d %H:%M") if e.completed_date else None,
        "num_observations": len(e.observations)
    }), 200


@evaluation_bp.route('/<int:evaluation_id>/start', methods=['POST'])
@role_required(ROLE_DOCENTE)
def start_evaluation(evaluation_id):
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404
    eval_result, error = EvaluationService.start_evaluation(evaluation_id)
    if error:
        return jsonify({"error": error}), 400

    AuditService.log(f"Evaluación ID {evaluation_id} iniciada", entity_type="EVALUATION", entity_id=evaluation_id)
    return jsonify({"message": "Evaluación iniciada exitosamente"}), 200


@evaluation_bp.route('/<int:evaluation_id>/observations', methods=['POST'])
@role_required(ROLE_DOCENTE)
def add_observation(evaluation_id):
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404
    data = request.get_json() or {}
    description = data.get('description', '').strip()
    page_number = data.get('page_number')
    line_number = data.get('line_number')

    if not description:
        return jsonify({"error": "La descripción de la observación es requerida"}), 400

    obs, error = EvaluationService.add_observation(evaluation_id, description, page_number, line_number)
    if error:
        return jsonify({"error": error}), 400

    return jsonify({
        "message": "Observación registrada exitosamente",
        "observation_id": obs.id
    }), 201


@evaluation_bp.route('/<int:evaluation_id>/complete', methods=['POST'])
@role_required(ROLE_DOCENTE)
def complete_evaluation(evaluation_id):
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404
    data = request.get_json() or {}
    result = data.get('result', '').strip().upper()

    if not result:
        return jsonify({"error": "El resultado es requerido (APROBADO, OBSERVADO, RECHAZADO)"}), 400

    eval_result, error = EvaluationService.complete_evaluation(evaluation_id, result)
    if error:
        return jsonify({"error": error}), 400

    AuditService.log(
        f"Evaluación ID {evaluation_id} completada con resultado: {result}",
        entity_type="EVALUATION",
        entity_id=evaluation_id
    )

    return jsonify({"message": f"Evaluación completada: {result}"}), 200


@evaluation_bp.route('/my/thesis/<int:thesis_id>', methods=['GET'])
@role_required(ROLE_DOCENTE)
def get_my_evaluation(thesis_id):
    """Evaluación del docente autenticado para un expediente concreto."""
    teacher = Teacher.query.filter_by(user_id=int(get_jwt_identity())).first()
    if not teacher:
        return jsonify({"error": "El usuario autenticado no tiene perfil de docente."}), 403
    juries = Jury.query.filter_by(thesis_id=thesis_id, teacher_id=teacher.id).all()
    if not juries:
        return jsonify({"error": "No está asignado como jurado de este expediente."}), 403
    jury_ids = [j.id for j in juries]
    evaluation = Evaluation.query.filter(Evaluation.jury_id.in_(jury_ids)).first()
    if not evaluation:
        return jsonify({"error": "No existe una evaluación asignada para este expediente."}), 404
    return jsonify({
        "id": evaluation.id,
        "jury_id": evaluation.jury_id,
        "role": juries[0].role,
        "status": evaluation.status,
        "start_date": evaluation.start_date.strftime("%Y-%m-%d %H:%M") if evaluation.start_date else None,
        "due_date": evaluation.due_date.strftime("%Y-%m-%d %H:%M") if evaluation.due_date else None,
        "completed_date": evaluation.completed_date.strftime("%Y-%m-%d %H:%M") if evaluation.completed_date else None,
        "num_observations": len(evaluation.observations)
    }), 200


@evaluation_bp.route('/overdue', methods=['GET'])
@role_required('SECRETARIA', 'ADMINISTRADOR')
def get_overdue():
    overdue = EvaluationService.get_overdue_evaluations()
    result = []
    for e in overdue:
        result.append({
            "id": e.id,
            "jury_id": e.jury_id,
            "status": e.status,
            "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None
        })
    return jsonify(result), 200


@evaluation_bp.route('/summary/<int:thesis_id>', methods=['GET'])
@token_required
def get_status_summary(thesis_id):
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver el resumen de esta tesis"}), 403
    summary = EvaluationService.get_status_summary(thesis_id)
    return jsonify(summary), 200
