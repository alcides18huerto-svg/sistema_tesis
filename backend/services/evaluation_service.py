from datetime import datetime
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.observation import Observation
from backend.models.thesis import Thesis
from backend.services.notification_service import NotificationService
from backend.services.business_days_service import BusinessDaysService
from backend.extensions import db

# Estados terminales: una evaluación en estos estados no se reescribe.
TERMINAL_EVAL_STATUSES = ("APROBADO", "RECHAZADO")


class EvaluationService:
    @staticmethod
    def get_by_jury(jury_id: int):
        return Evaluation.query.filter_by(jury_id=jury_id).first()

    @staticmethod
    def get_by_thesis(thesis_id: int):
        juries = Jury.query.filter_by(thesis_id=thesis_id).all()
        jury_ids = [j.id for j in juries]
        return Evaluation.query.filter(Evaluation.jury_id.in_(jury_ids)).all()

    @staticmethod
    def get_by_id(evaluation_id: int):
        return Evaluation.query.get(evaluation_id)

    @staticmethod
    def start_evaluation(evaluation_id: int):
        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        if evaluation.status != "PENDIENTE":
            return None, "La evaluación ya fue iniciada."

        evaluation.status = "EN_CURSO"
        evaluation.start_date = datetime.utcnow()
        db.session.commit()
        return evaluation, None

    @staticmethod
    def add_observation(evaluation_id: int, description: str, page_number: int = None):
        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        if evaluation.status in TERMINAL_EVAL_STATUSES:
            return None, "La evaluación ya está finalizada; no se pueden agregar observaciones."

        obs = Observation(
            evaluation_id=evaluation_id,
            description=description,
            page_number=page_number
        )
        db.session.add(obs)

        evaluation.status = "OBSERVADO"
        db.session.commit()

        jury = Jury.query.get(evaluation.jury_id)
        if jury:
            thesis = Thesis.query.get(jury.thesis_id)
            if thesis and thesis.author and thesis.author.user_id:
                NotificationService.send(
                    thesis.author.user_id,
                    f"Se registró una observación en su tesis '{thesis.title}': {description[:80]}"
                )

        return obs, None

    @staticmethod
    def complete_evaluation(evaluation_id: int, result: str):
        if result not in ("APROBADO", "OBSERVADO", "RECHAZADO"):
            return None, "Resultado inválido. Use: APROBADO, OBSERVADO, RECHAZADO."

        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        if evaluation.status in TERMINAL_EVAL_STATUSES:
            return None, "La evaluación ya está finalizada y no puede modificarse."

        evaluation.status = result
        evaluation.completed_date = datetime.utcnow()
        db.session.commit()

        jury = Jury.query.get(evaluation.jury_id)
        if jury:
            thesis = Thesis.query.get(jury.thesis_id)
            if thesis:
                all_evals = EvaluationService.get_by_thesis(thesis.id)
                if all_evals and all(e.status in TERMINAL_EVAL_STATUSES for e in all_evals):
                    thesis.status = "RECHAZADO" if any(
                        e.status == "RECHAZADO" for e in all_evals
                    ) else "APROBADO"
                    db.session.commit()
                if thesis.author and thesis.author.user_id:
                    NotificationService.send(
                        thesis.author.user_id,
                        f"Su tesis '{thesis.title}' fue evaluada como: {result}"
                    )

        return evaluation, None

    @staticmethod
    def get_overdue_evaluations():
        now = datetime.utcnow()
        return Evaluation.query.filter(
            Evaluation.due_date < now,
            Evaluation.status.in_(["PENDIENTE", "EN_CURSO"])
        ).all()

    @staticmethod
    def get_status_summary(thesis_id: int):
        evaluations = EvaluationService.get_by_thesis(thesis_id)
        summary = {
            "total": len(evaluations),
            "pendientes": sum(1 for e in evaluations if e.status == "PENDIENTE"),
            "en_curso": sum(1 for e in evaluations if e.status == "EN_CURSO"),
            "aprobados": sum(1 for e in evaluations if e.status == "APROBADO"),
            "observados": sum(1 for e in evaluations if e.status == "OBSERVADO"),
            "rechazados": sum(1 for e in evaluations if e.status == "RECHAZADO"),
        }
        return summary
