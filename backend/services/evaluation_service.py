from datetime import datetime
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.observation import Observation
from backend.models.thesis import Thesis
from backend.services.notification_service import NotificationService
from backend.services.business_days_service import BusinessDaysService
from backend.services.thesis_state_machine import ThesisStateMachine
from backend.utils.constants import (
    THESIS_STATUS_APROBADO,
    THESIS_STATUS_OBSERVADO,
    THESIS_STATUS_RECHAZADO,
)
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

        if EvaluationService.is_overdue(evaluation):
            return None, "El plazo de revisión venció; no es posible iniciar la evaluación."

        evaluation.status = "EN_CURSO"
        evaluation.start_date = datetime.utcnow()
        db.session.commit()
        return evaluation, None

    @staticmethod
    def is_overdue(evaluation, now: datetime = None) -> bool:
        """True si la evaluación ya superó su fecha límite (15 días hábiles)."""
        if not evaluation or not evaluation.due_date:
            return False
        return (now or datetime.utcnow()) > evaluation.due_date

    @staticmethod
    def add_observation(evaluation_id: int, description: str, page_number: int = None, line_number: int = None):
        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        if evaluation.status in TERMINAL_EVAL_STATUSES:
            return None, "La evaluación ya está finalizada; no se pueden agregar observaciones."
        if EvaluationService.is_overdue(evaluation):
            return None, "El plazo de revisión venció; no se pueden registrar observaciones."

        jury = Jury.query.get(evaluation.jury_id)
        thesis = Thesis.query.get(jury.thesis_id) if jury else None
        if not thesis:
            return None, "El expediente asociado a la evaluación no existe."
        if ThesisStateMachine.is_terminal(thesis):
            return None, "El expediente ya está dictaminado; no admite observaciones."

        obs = Observation(
            evaluation_id=evaluation_id,
            description=description,
            page_number=page_number,
            line_number=line_number
        )
        db.session.add(obs)

        evaluation.status = "OBSERVADO"

        # El expediente también pasa a OBSERVADO para que el tesista lo vea.
        if ThesisStateMachine.can_transition(thesis, THESIS_STATUS_OBSERVADO):
            ThesisStateMachine.transition(thesis, THESIS_STATUS_OBSERVADO)
        db.session.commit()

        if jury:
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

        # Plazo normativo: vencido el término no se admiten dictámenes.
        if EvaluationService.is_overdue(evaluation):
            return None, (
                "El plazo de 15 días hábiles venció el "
                f"{evaluation.due_date:%d/%m/%Y}. No se puede registrar el dictamen."
            )

        jury = Jury.query.get(evaluation.jury_id)
        thesis = Thesis.query.get(jury.thesis_id) if jury else None
        if not thesis:
            return None, "El expediente asociado a la evaluación no existe."
        if ThesisStateMachine.is_terminal(thesis):
            return None, "El expediente ya está dictaminado."

        evaluation.status = result
        evaluation.completed_date = datetime.utcnow()

        # Cierre del expediente cuando toda la terna terminó.
        EvaluationService._advance_thesis_status(thesis, result)
        db.session.commit()

        if thesis.author and thesis.author.user_id:
            NotificationService.send(
                thesis.author.user_id,
                f"Su tesis '{thesis.title}' fue evaluada como: {result}"
            )

        return evaluation, None

    @staticmethod
    def _advance_thesis_status(thesis, last_result: str):
        """Actualiza el estado del expediente tras un dictamen, vía la máquina.

        Regla:
          * RECHAZADO -> expediente RECHAZADO (un rechazo basta para no aprobar).
          * Si toda la terna terminó sin rechazos -> APROBADO (incluye el caso
            de un dictamen OBSERVADO que resulta ser el último).
          * En cualquier otro caso -> OBSERVADO (aún hay revisiones pendientes).
        """
        statuses = [e.status for e in EvaluationService.get_by_thesis(thesis.id)]
        any_rejected = any(s == "RECHAZADO" for s in statuses)
        all_done = bool(statuses) and all(s in TERMINAL_EVAL_STATUSES for s in statuses)

        def go(target):
            """Aplica la transición si la máquina la permite (idempotente)."""
            if ThesisStateMachine.can_transition(thesis, target):
                ThesisStateMachine.transition(thesis, target)

        if last_result == "APROBADO":
            go(THESIS_STATUS_APROBADO)
        elif last_result == "RECHAZADO":
            go(THESIS_STATUS_RECHAZADO)
        elif all_done and not any_rejected:
            # Todos los jurados se pronunciaron sin rechazos: se cierra.
            go(THESIS_STATUS_APROBADO)
        elif any_rejected:
            go(THESIS_STATUS_RECHAZADO)
        else:
            # Quedan revisiones pendientes: el expediente sigue observado.
            go(THESIS_STATUS_OBSERVADO)
        return None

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
