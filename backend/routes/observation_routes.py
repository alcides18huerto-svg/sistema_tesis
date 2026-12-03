from flask import Blueprint, request, jsonify
from backend.models.observation import Observation
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.thesis import Thesis
from backend.services.audit_service import AuditService
from backend.services.notification_service import NotificationService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import ROLE_JURADO
from backend.utils.access_control import can_access_evaluation, can_modify_observation
from backend.extensions import db

observation_bp = Blueprint('observation_bp', __name__)


@observation_bp.route('/evaluation/<int:evaluation_id>', methods=['GET'])
@token_required
def get_observations_by_evaluation(evaluation_id):
    from backend.services.evaluation_service import EvaluationService
    evaluation = Evaluation.query.get(evaluation_id)
    if not evaluation:
        return jsonify({"error": "Evaluación no encontrada"}), 404
    if not can_access_evaluation(get_request_user(), get_request_role(), evaluation):
        return jsonify({"error": "No tiene permiso para ver estas observaciones"}), 403
    observations = Observation.query.filter_by(evaluation_id=evaluation_id).order_by(Observation.created_at.desc()).all()
    result = []
    for o in observations:
        result.append({
            "id": o.id,
            "evaluation_id": o.evaluation_id,
            "description": o.description,
            "page_number": o.page_number,
            "line_number": getattr(o, 'line_number', None),
            "status": o.status,
            "can_delete": (
                get_request_role() == ROLE_JURADO
                and can_modify_observation(get_request_user(), get_request_role(), o)
                and EvaluationService.can_remove_draft_observation(o, evaluation)
            ),
            "created_at": o.created_at.strftime("%Y-%m-%d %H:%M") if o.created_at else None
        })
    return jsonify(result), 200


@observation_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def get_observations_by_thesis(thesis_id):
    from backend.utils.access_control import can_access_thesis_id
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver las observaciones de esta tesis"}), 403
    from backend.services.evaluation_service import EvaluationService
    evaluations = EvaluationService.get_by_thesis(thesis_id)
    result = []
    for e in evaluations:
        for o in e.observations:
            result.append({
                "id": o.id,
                "evaluation_id": o.evaluation_id,
                "description": o.description,
                "page_number": o.page_number,
                "line_number": getattr(o, 'line_number', None),
                "status": o.status,
                "created_at": o.created_at.strftime("%Y-%m-%d %H:%M") if o.created_at else None
            })
    return jsonify(result), 200


@observation_bp.route('/<int:observation_id>/resolve', methods=['PUT'])
@role_required(ROLE_JURADO, 'SECRETARIA', 'ADMINISTRADOR')
def resolve_observation(observation_id):
    obs = Observation.query.get_or_404(observation_id)
    if not can_modify_observation(get_request_user(), get_request_role(), obs):
        return jsonify({"error": "No tiene permiso para resolver esta observación"}), 403
    obs.status = "RESUELTA"
    db.session.commit()

    evaluation = Evaluation.query.get(obs.evaluation_id)
    if evaluation:
        jury = Jury.query.get(evaluation.jury_id)
        if jury:
            thesis = Thesis.query.get(jury.thesis_id)
            if thesis and thesis.author and thesis.author.user_id:
                NotificationService.send(
                    thesis.author.user_id,
                    f"Observación en su tesis '{thesis.title}' ha sido marcada como resuelta."
                )

    AuditService.log(f"Observación ID {observation_id} resuelta", entity_type="OBSERVATION", entity_id=observation_id)
    return jsonify({"message": "Observación marcada como resuelta"}), 200


@observation_bp.route('/<int:observation_id>', methods=['DELETE'])
@role_required('ADMINISTRADOR', 'SECRETARIA')
def delete_observation(observation_id):
    obs = Observation.query.get_or_404(observation_id)
    db.session.delete(obs)
    db.session.commit()
    return jsonify({"message": "Observación eliminada"}), 200
