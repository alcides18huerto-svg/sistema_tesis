"""Endpoints del Flujo de Etapas Dinámico (/api/stages).

Roles (validados contra BD en cada petición):
- TESISTA: ver su flujo, subir PDF, enviar a revisión.
- JURADO (asesor/jurado): bandeja de asignadas, observar/aprobar.
- SECRETARIA/ADMINISTRADOR: expedientes, visto bueno, asignar asesor/jurado.
"""
from flask import Blueprint, request, jsonify
from backend.models.thesis import Thesis
from backend.models.teacher import Teacher
from backend.models.student import Student
from backend.models.thesis_stage import STAGE_REQUIRED_DOCS
from backend.services.stage_flow_service import StageFlowService, StageFlowError
from backend.services.workflow_service import WorkflowService
from backend.services.document_service import DocumentService
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.access_control import can_access_thesis, get_teacher_by_user, get_student_by_user
from backend.utils.validators import sanitize_string
from backend.extensions import db

stage_bp = Blueprint("stage_bp", __name__)


def _thesis_or_404(thesis_id):
    t = Thesis.query.get(thesis_id)
    if not t:
        return None, (jsonify({"error": "Expediente no encontrado"}), 404)
    if not can_access_thesis(get_request_user(), get_request_role(), t):
        return None, (jsonify({"error": "No tiene permiso para ver este expediente"}), 403)
    return t, None


def _run(fn):
    try:
        return fn()
    except StageFlowError as e:
        return jsonify({"error": e.message}), e.status


@stage_bp.route("/thesis/<int:thesis_id>/flow", methods=["GET"])
@token_required
def get_flow(thesis_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    return jsonify(StageFlowService.get_flow(t)), 200


@stage_bp.route("/thesis/<int:thesis_id>/workflow", methods=["GET"])
@token_required
def get_workflow(thesis_id):
    """Pasos de cada etapa (Proyecto, Borrador, Sustentación, Cierre) del expediente."""
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    return jsonify(WorkflowService.get_workflow(t)), 200


@stage_bp.route("/thesis/<int:thesis_id>/workflow/<stage_code>/<step_code>/complete", methods=["POST"])
@token_required
def complete_workflow_step(thesis_id, stage_code, step_code):
    """Completa el paso activo. El rol responsable lo valida el servicio."""
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    data = request.get_json(silent=True) or {}
    def work():
        row = WorkflowService.complete_step(
            t, stage_code.upper(), step_code.upper(), get_request_user(), get_request_role(),
            decision=data.get("decision"),
            note=sanitize_string(str(data.get("note") or "")),
            reference=sanitize_string(str(data.get("reference") or "")))
        return jsonify({"message": "Paso registrado", "step": row.to_dict(),
                        "workflow": WorkflowService.get_workflow(t)}), 200
    return _run(work)


@stage_bp.route("/my/flow", methods=["GET"])
@role_required("TESISTA")
def my_flow():
    student = get_student_by_user(get_request_user().id)
    if not student:
        return jsonify({"error": "Sin perfil de tesista"}), 403
    t = Thesis.query.filter_by(student_id=student.id).order_by(Thesis.submission_date.desc()).first()
    if not t:
        # Tesistas creados antes de este ajuste: se genera el expediente base
        # en la primera consulta al flujo (solo Etapa 1 abierta).
        t = StageFlowService.ensure_thesis_for_student(student)
        db.session.commit()
    return jsonify(StageFlowService.get_flow(t)), 200


@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/submit", methods=["POST"])
@role_required("TESISTA")
def submit_stage(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        StageFlowService.submit(t, stage, get_request_user(), get_request_role())
        return jsonify({"message": f"'{stage.name}' enviado a revisión", "stage": stage.to_dict()}), 200
    return _run(work)

@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/withdraw", methods=["POST"])
@role_required("TESISTA")
def withdraw_stage(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        StageFlowService.withdraw_submission(t, stage, get_request_user(), get_request_role())
        return jsonify({
            "message": f"'{stage.name}' quedó habilitada para editar la solicitud.",
            "stage": stage.to_dict(),
        }), 200
    return _run(work)


@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/documents", methods=["POST"])
@role_required("TESISTA")
def upload_stage_document(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    if "file" not in request.files:
        return jsonify({"error": "No se envió ningún archivo"}), 400
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        if stage.status not in ("en_proceso", "observado"):
            raise StageFlowError("No puede subir documentos en este estado de la etapa", 409)

        # El tipo enviado por la tarjeta de documento permite que el checklist
        # normativo marque el requisito correcto (antes todo se guardaba como
        # PDF_TESIS y los requisitos nunca se completaban).
        doc_type = sanitize_string(request.form.get("type", "")).strip().upper()
        allowed_types = {t for t, _label, _optional in STAGE_REQUIRED_DOCS.get(stage.code, [])}
        if doc_type and doc_type not in allowed_types:
            raise StageFlowError("Tipo de documento no válido para esta etapa", 400)

        doc, error = DocumentService.upload(thesis_id, request.files["file"],
                                            sanitize_string(request.form.get("name", "")),
                                            doc_type or None)
        if error:
            raise StageFlowError(error, 400)
        doc.thesis_stage_id = stage.id
        from backend.extensions import db
        db.session.commit()
        AuditService.log(f"PDF subido a etapa '{stage.name}' (tesis {thesis_id})",
                         entity_type="DOCUMENT", entity_id=doc.id)
        return jsonify({"message": "PDF subido", "document": {"id": doc.id, "name": doc.name}}), 201
    return _run(work)


@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/review", methods=["POST"])
@role_required("JURADO")
def review_stage(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    data = request.get_json() or {}
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        StageFlowService.review(t, stage, get_request_user(), get_request_role(),
                                data.get("decision"), sanitize_string(data.get("observacion", "")),
                                data.get("category", "general"))
        return jsonify({"message": "Revisión registrada", "stage": stage.to_dict()}), 200
    return _run(work)


@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/observations", methods=["POST"])
@role_required("JURADO", "SECRETARIA", "ADMINISTRADOR")
def add_observation(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    data = request.get_json() or {}
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        obs = StageFlowService.add_observation(t, stage, get_request_user(), get_request_role(),
                                               sanitize_string(data.get("content", "")),
                                               data.get("category", "general"))
        return jsonify({"message": "Observación registrada", "observation": obs.to_dict()}), 201
    return _run(work)


@stage_bp.route("/thesis/<int:thesis_id>/stages/<int:stage_id>/secretaria-validate", methods=["POST"])
@role_required("SECRETARIA", "ADMINISTRADOR")
def secretaria_validate(thesis_id, stage_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    def work():
        stage = StageFlowService._get_stage(thesis_id, stage_id)
        StageFlowService.secretaria_validate(t, stage, get_request_user(), get_request_role())
        message = (
            f"Subsanación de '{stage.name}' enviada al tesista"
            if stage.status == "observado"
            else f"Envío de '{stage.name}' autorizado para revisión del jurado"
            if stage.status == "en_revision"
            else f"Visto bueno: '{stage.name}' completada"
        )
        return jsonify({"message": message,
                        "stage": stage.to_dict()}), 200
    return _run(work)


@stage_bp.route("/secretaria/expedientes", methods=["GET"])
@role_required("SECRETARIA", "ADMINISTRADOR")
def secretaria_expedientes():
    rows = []
    for t in Thesis.query.order_by(Thesis.submission_date.desc()).all():
        flow = StageFlowService.get_flow(t)
        stages_summary = []
        for s in flow["stages"]:
            checklist = s.get("checklist") or {}
            latest_event = next((
                event for event in flow.get("events", [])
                if event.get("thesis_stage_id") == s.get("id")
            ), None)
            event_type = str((latest_event or {}).get("event_type") or "").lower()
            event_description = str((latest_event or {}).get("description") or "").lower()
            is_subsanacion = (
                s.get("status") == "pendiente_secretaria"
                and (
                    event_type == "envio_subsanacion_secretaria"
                    or "subsan" in event_description
                )
            )
            stages_summary.append({
                "id": s.get("id"), "code": s.get("code"), "name": s.get("name"), "order": s.get("order"),
                "status": s.get("status"), "deadline": s.get("deadline"),
                "submitted_at": s.get("submitted_at"), "completed_at": s.get("completed_at"),
                "documents": len(s.get("documents") or []),
                "observations": len(s.get("observations") or []),
                "checklist_complete": bool(checklist.get("complete")),
                "is_subsanacion": is_subsanacion,
            })
        rows.append({"thesis": flow["thesis"], "progress_percent": flow["progress_percent"],
                     "current_stage": flow["current_stage"], "stages": stages_summary})
    return jsonify(rows), 200


@stage_bp.route("/docente/mis-tesis", methods=["GET"])
@stage_bp.route("/jurado/mis-tesis", methods=["GET"])
@role_required("JURADO")
def jurado_mis_tesis():
    teacher = get_teacher_by_user(get_request_user().id)
    if not teacher:
        return jsonify([]), 200
    from sqlalchemy import or_, and_
    from backend.models.jury import Jury
    from backend.utils.constants import (
        ACTIVE_JURY_STATUSES,
        JURY_ROLE_ACCESITARIO,
        TITULAR_JURY_ROLES,
    )
    active_jury_membership = and_(
        Jury.teacher_id == teacher.id,
        Jury.status.in_(ACTIVE_JURY_STATUSES),
        or_(
            Jury.role.in_(TITULAR_JURY_ROLES),
            and_(
                Jury.role == JURY_ROLE_ACCESITARIO,
                Jury.activated_at.isnot(None),
                Jury.replaces_jury_id.isnot(None),
                Jury.substituted_role.in_(TITULAR_JURY_ROLES),
            ),
        ),
    )
    theses = (Thesis.query.outerjoin(Jury, Jury.thesis_id == Thesis.id)
               .filter(or_(
                   active_jury_membership,
                   Thesis.advisor_teacher_id == teacher.id,
               ))
              .distinct().order_by(Thesis.submission_date.desc()).all())
    rows = []
    for t in theses:
        flow = StageFlowService.get_flow(t)
        stages_summary = []
        for s in flow["stages"]:
            checklist = s.get("checklist") or {}
            stages_summary.append({
                "id": s.get("id"), "code": s.get("code"), "name": s.get("name"), "order": s.get("order"),
                "status": s.get("status"), "deadline": s.get("deadline"),
                "submitted_at": s.get("submitted_at"), "completed_at": s.get("completed_at"),
                "documents": len(s.get("documents") or []),
                "observations": len(s.get("observations") or []),
                "checklist_complete": bool(checklist.get("complete")),
            })
        rows.append({"thesis": flow["thesis"], "progress_percent": flow["progress_percent"],
                     "current_stage": flow["current_stage"], "stages": stages_summary})
    return jsonify(rows), 200


@stage_bp.route("/thesis/<int:thesis_id>/timeline", methods=["GET"])
@token_required
def timeline(thesis_id):
    t, err = _thesis_or_404(thesis_id)
    if err:
        return err
    return jsonify(StageFlowService.get_flow(t)["events"]), 200
