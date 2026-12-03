from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from backend.models.evaluation import Evaluation, EVAL_STAGES, EVAL_STAGE_ORDER
from backend.services.evaluation_service import EvaluationService
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import ROLE_JURADO
from backend.utils.access_control import can_access_evaluation, can_access_thesis_id, is_active_jury
from backend.models.jury import Jury
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis


def _assigned_teacher_can_edit(evaluation_id):
    evaluation = EvaluationService.get_by_id(evaluation_id)
    if not evaluation:
        return False, "Evaluación no encontrada."
    jury = Jury.query.get(evaluation.jury_id)
    teacher = Teacher.query.get(jury.teacher_id) if jury else None
    if not teacher or str(teacher.user_id) != str(get_jwt_identity()):
        return False, "La evaluación no está asignada a este jurado."
    if not is_active_jury(jury):
        return False, (
            "Aún no tiene permiso activo para evaluar este expediente. "
            "Los accesitarios en reserva deben ser activados por Secretaría."
        )
    return True, None

evaluation_bp = Blueprint('evaluation_bp', __name__)


def _valid_stage(stage):
    """Normaliza y valida el parámetro stage."""
    if not stage:
        return None
    stage = stage.strip().upper()
    return stage if stage in EVAL_STAGES else None


@evaluation_bp.route('/thesis/<int:thesis_id>', methods=['GET'])
@token_required
def get_evaluations_by_thesis(thesis_id):
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver las evaluaciones de esta tesis"}), 403
    stage = _valid_stage(request.args.get('stage'))
    evaluations = EvaluationService.get_by_thesis(thesis_id, stage=stage)
    result = []
    for e in evaluations:
        result.append({
            "id": e.id,
            "jury_id": e.jury_id,
            "eval_stage": e.eval_stage,
            "status": e.status,
            "start_date": e.start_date.strftime("%Y-%m-%d %H:%M") if e.start_date else None,
            "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None,
            "completed_date": e.completed_date.strftime("%Y-%m-%d %H:%M") if e.completed_date else None,
            "num_observations": len(e.observations),
            "rubric_dominio": e.rubric_dominio,
            "rubric_metodologia": e.rubric_metodologia,
            "rubric_defensa": e.rubric_defensa,
            "rubric_total": e.rubric_total,
            "comments": e.comments,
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
        "eval_stage": e.eval_stage,
        "status": e.status,
        "start_date": e.start_date.strftime("%Y-%m-%d %H:%M") if e.start_date else None,
        "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None,
        "completed_date": e.completed_date.strftime("%Y-%m-%d %H:%M") if e.completed_date else None,
        "num_observations": len(e.observations),
        "rubric_dominio": e.rubric_dominio,
        "rubric_metodologia": e.rubric_metodologia,
        "rubric_defensa": e.rubric_defensa,
        "rubric_total": e.rubric_total,
        "comments": e.comments,
    }), 200


@evaluation_bp.route('/<int:evaluation_id>/start', methods=['POST'])
@role_required(ROLE_JURADO)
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
@role_required(ROLE_JURADO)
def add_observation(evaluation_id):
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404

    # Validar que la etapa anterior esté aprobada
    evaluation = EvaluationService.get_by_id(evaluation_id)
    jury = Jury.query.get(evaluation.jury_id) if evaluation else None
    thesis = Thesis.query.get(jury.thesis_id) if jury else None
    if thesis and not EvaluationService.can_evaluate_stage(thesis, evaluation.eval_stage):
        return jsonify({"error": "No puede registrar observaciones en esta etapa: la etapa anterior no ha sido aprobada."}), 409

    data = request.get_json() or {}
    raw_description = data.get('description', '')
    if not isinstance(raw_description, str):
        return jsonify({"error": "La descripción de la observación debe ser texto."}), 400
    description = raw_description.strip()
    page_number = data.get('page_number')
    line_number = data.get('line_number')

    if not description:
        return jsonify({"error": "La descripción de la observación es requerida"}), 400
    for value in (page_number, line_number):
        if value is not None and (type(value) is not int or value < 1):
            return jsonify({"error": "La página y la línea deben ser enteros positivos."}), 400

    obs, error = EvaluationService.add_observation(evaluation_id, description, page_number, line_number)
    if error:
        return jsonify({"error": error}), 400
    AuditService.log(
        f"Jurado guardó observación preliminar ID {obs.id} de evaluación {evaluation_id}",
        entity_type="OBSERVATION", entity_id=obs.id,
    )

    return jsonify({
        "message": "Observación registrada exitosamente",
        "observation_id": obs.id,
        "evaluation_status": "EN_CURSO",
        "can_delete": EvaluationService.can_remove_draft_observation(obs, evaluation),
    }), 201


@evaluation_bp.route('/<int:evaluation_id>/observations/<int:observation_id>', methods=['DELETE'])
@role_required(ROLE_JURADO)
def delete_draft_observation(evaluation_id, observation_id):
    """Solo el jurado propietario puede quitar una nota del ciclo abierto."""
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404
    from backend.models.observation import Observation
    from backend.extensions import db
    obs = Observation.query.filter_by(id=observation_id, evaluation_id=evaluation_id).first()
    if not obs:
        return jsonify({"error": "Observación no encontrada en esta evaluación."}), 404
    evaluation = EvaluationService.get_by_id(evaluation_id)
    if not EvaluationService.can_remove_draft_observation(obs, evaluation):
        return jsonify({
            "error": "Solo puede eliminar observaciones preliminares del ciclo actual, dentro del plazo y antes de dictaminar."
        }), 409
    db.session.delete(obs)
    db.session.commit()
    AuditService.log(
        f"Jurado eliminó observación preliminar ID {observation_id} de evaluación {evaluation_id}",
        entity_type="OBSERVATION", entity_id=observation_id,
    )
    return jsonify({"message": "Observación preliminar eliminada."}), 200


@evaluation_bp.route('/<int:evaluation_id>/complete', methods=['POST'])
@role_required(ROLE_JURADO)
def complete_evaluation(evaluation_id):
    allowed, error = _assigned_teacher_can_edit(evaluation_id)
    if not allowed:
        return jsonify({"error": error}), 403 if error != "Evaluación no encontrada." else 404

    # Validar que la etapa anterior esté aprobada
    evaluation = EvaluationService.get_by_id(evaluation_id)
    jury = Jury.query.get(evaluation.jury_id) if evaluation else None
    thesis = Thesis.query.get(jury.thesis_id) if jury else None
    if thesis and not EvaluationService.can_evaluate_stage(thesis, evaluation.eval_stage):
        return jsonify({"error": "No puede dictaminar esta etapa: la etapa anterior no ha sido aprobada por todos los jurados."}), 409

    data = request.get_json() or {}
    result = data.get('result', '').strip().upper()
    rubric = data.get('rubric')
    comments = data.get('comments', '').strip()

    if not result:
        return jsonify({"error": "El resultado es requerido (APROBADO, OBSERVADO, RECHAZADO)"}), 400

    # Comentarios generales opcionales: no se exige comentario para dictaminar.

    if data.get('signed_report_id'):
        from backend.models.document import Document
        signed_report = Document.query.filter_by(
            id=data.get('signed_report_id'),
            thesis_id=thesis.id,
            type='INFORME_JURADO',
        ).first()
        expected_tag = f"jurado {evaluation.jury_id} {evaluation.eval_stage}".lower()
        if not signed_report or not (signed_report.file_path or '').lower().endswith(('.pdf', '.doc', '.docx')):
            return jsonify({"error": "El informe firmado debe ser PDF o Word de esta etapa."}), 400
        if expected_tag not in (signed_report.name or '').lower():
            return jsonify({"error": "El informe firmado no pertenece a su jurado y etapa."}), 403
    elif result in ('APROBADO', 'RECHAZADO'):
        return jsonify({"error": "Adjunte el informe firmado (PDF o Word) antes de enviar el dictamen final."}), 400

    # Comentarios generales: opcionales, solo se guardan si se escribieron.
    if comments and evaluation:
        evaluation.comments = comments

    eval_result, error = EvaluationService.complete_evaluation(evaluation_id, result, rubric)
    if error:
        return jsonify({"error": error}), 400

    AuditService.log(
        f"Evaluación ID {evaluation_id} ({evaluation.eval_stage}) completada con resultado: {result}",
        entity_type="EVALUATION",
        entity_id=evaluation_id
    )

    return jsonify({"message": f"Evaluación completada: {result} (etapa {evaluation.eval_stage})"}), 200


@evaluation_bp.route('/my/thesis/<int:thesis_id>', methods=['GET'])
@role_required(ROLE_JURADO)
def get_my_evaluation(thesis_id):
    """Evaluación del jurado autenticado para un expediente y etapa concretos."""
    teacher = Teacher.query.filter_by(user_id=int(get_jwt_identity())).first()
    if not teacher:
        return jsonify({"error": "El usuario autenticado no tiene perfil de jurado."}), 403
    all_juries = Jury.query.filter_by(thesis_id=thesis_id, teacher_id=teacher.id).all()
    if not all_juries:
        return jsonify({"error": "No está asignado como jurado de este expediente."}), 403
    juries = [j for j in all_juries if is_active_jury(j)]
    if not juries:
        return jsonify({
            "error": "Aún no se le ha dado paso como evaluador activo en este expediente (jurado en reserva o sustituido)."
        }), 403

    stage = _valid_stage(request.args.get('stage'))
    jury_ids = [j.id for j in juries]
    if request.args.get('stage') and not stage:
        return jsonify({"error": "Etapa de evaluación no válida."}), 400
    if not stage:
        thesis = Thesis.query.get(thesis_id)
        stage = (thesis.current_stage if thesis else None) or 'PROYECTO'
    # Nunca devolver un dictamen de otra etapa, aunque la solicitada aún
    # no tenga evaluaciones creadas por Secretaría.
    evaluation = Evaluation.query.filter(
        Evaluation.jury_id.in_(jury_ids),
        Evaluation.eval_stage == stage
    ).first()

    if not evaluation:
        return jsonify({"error": "No existe una evaluación asignada para este expediente."}), 404

    active_jury = next((j for j in juries if j.id == evaluation.jury_id), juries[0])

    return jsonify({
        "id": evaluation.id,
        "jury_id": evaluation.jury_id,
        "eval_stage": evaluation.eval_stage,
        "role": active_jury.effective_role,
        "original_role": active_jury.role,
        "is_accesitario_activado": (active_jury.role or '').upper() == 'ACCESITARIO',
        "status": evaluation.status,
        "start_date": evaluation.start_date.strftime("%Y-%m-%d %H:%M") if evaluation.start_date else None,
        "due_date": evaluation.due_date.strftime("%Y-%m-%d %H:%M") if evaluation.due_date else None,
        "completed_date": evaluation.completed_date.strftime("%Y-%m-%d %H:%M") if evaluation.completed_date else None,
        "num_observations": len(evaluation.observations),
        "rubric_dominio": evaluation.rubric_dominio,
        "rubric_metodologia": evaluation.rubric_metodologia,
        "rubric_defensa": evaluation.rubric_defensa,
        "rubric_total": evaluation.rubric_total,
        "comments": evaluation.comments,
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
            "eval_stage": e.eval_stage,
            "status": e.status,
            "due_date": e.due_date.strftime("%Y-%m-%d %H:%M") if e.due_date else None
        })
    return jsonify(result), 200


@evaluation_bp.route('/summary/<int:thesis_id>', methods=['GET'])
@token_required
def get_status_summary(thesis_id):
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para ver el resumen de esta tesis"}), 403
    stage = _valid_stage(request.args.get('stage'))
    summary = EvaluationService.get_status_summary(thesis_id, stage=stage)
    return jsonify(summary), 200
