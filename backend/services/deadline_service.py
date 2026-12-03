"""Plazos de revisión: consultar vencimientos persistidos sin recalcularlos."""
from datetime import datetime

from backend.models.thesis_stage import ThesisStage
from backend.services.business_days_service import BusinessDaysService


class DeadlineService:
    @staticmethod
    def overdue_evaluations(now=None):
        from backend.models.evaluation import Evaluation
        from backend.models.jury import Jury
        from backend.models.thesis import Thesis
        now = now or datetime.utcnow()
        candidates = Evaluation.query.filter(
            Evaluation.due_date < now,
            Evaluation.status.in_(("PENDIENTE", "EN_CURSO")),
        ).all()
        eligible = {}
        result = []
        for evaluation in candidates:
            jury = Jury.query.get(evaluation.jury_id)
            thesis = Thesis.query.get(jury.thesis_id) if jury else None
            if not thesis:
                continue
            if thesis.id not in eligible:
                eligible[thesis.id] = {e.id for e in DeadlineService.pending_reviews(thesis)}
            if evaluation.id in eligible[thesis.id]:
                result.append(evaluation)
        return result

    @staticmethod
    def pending_reviews(thesis, stage_code=None):
        if (thesis.status or "").upper() in ("RECHAZADO", "SUSTENTADO"):
            return []
        current = thesis.current_stage or "PROYECTO"
        stage_code = stage_code or current
        if stage_code != current:
            return []
        stage = ThesisStage.query.filter_by(thesis_id=thesis.id, code=stage_code).first()
        if stage:
            if stage.status != "en_revision" or stage.submitted_at is None:
                return []
        elif (thesis.stage_status or "").upper() != "EN_REVISION":
            # Compatibilidad con expedientes antiguos sin filas de etapas;
            # no generar esas filas ni iniciar plazos desde una consulta.
            return []
        from backend.services.evaluation_service import EvaluationService
        return [
            e for e in EvaluationService.effective_voting_evaluations(thesis.id, stage_code)
            if e.status in ("PENDIENTE", "EN_CURSO")
            and e.completed_date is None and e.due_date is not None
        ]

    @staticmethod
    def review_deadline(thesis, stage_code=None, now=None):
        evaluations = DeadlineService.pending_reviews(thesis, stage_code)
        if not evaluations:
            return None
        # Solo los pendientes determinan el plazo: un dictamen concluido no
        # vuelve urgente a toda la terna ni se heredan fechas de otra fase.
        due = min(e.due_date for e in evaluations)
        info = BusinessDaysService.deadline_status(due, now or datetime.utcnow())
        info.update({
            "stage": stage_code or thesis.current_stage or "PROYECTO",
            "tipo": "revision",
            "pending_evaluations": len(evaluations),
        })
        return info
