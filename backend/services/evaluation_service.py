from datetime import datetime, date
from backend.models.evaluation import Evaluation, EVAL_STAGES, EVAL_STAGE_ORDER
from backend.models.jury import Jury
from backend.models.observation import Observation
from backend.models.thesis import Thesis
from backend.models.thesis_stage import STAGE_DEFS, ThesisStage, StageObservation
from backend.services.notification_service import NotificationService
from backend.services.business_days_service import BusinessDaysService
from backend.services.thesis_state_machine import ThesisStateMachine
from backend.utils.access_control import is_active_jury
from backend.utils.constants import (
    STAGE_DEADLINE_DAYS,
    THESIS_STATUS_APROBADO,
    THESIS_STATUS_OBSERVADO,
    THESIS_STATUS_RECHAZADO,
    PRINCIPAL_JURY_ROLES,
)
from backend.extensions import db

# Estados terminales: una evaluación en estos estados no se reescribe.
TERMINAL_EVAL_STATUSES = ("APROBADO", "OBSERVADO", "RECHAZADO")
REQUIRED_VOTES = 3
# Etapa legada (theses.stage) que corresponde a cada etapa del flujo.
LEGACY_STAGE_NUMBER = {code: legacy for _order, code, _name, legacy in STAGE_DEFS}

# STAGE_DEADLINE_DAYS se importa desde constants (15 días hábiles en todas las etapas).


def _next_stage(current_stage):
    """Devuelve la etapa siguiente, o None si es la última."""
    idx = EVAL_STAGE_ORDER.get(current_stage)
    if idx is None or idx + 1 >= len(EVAL_STAGES):
        return None
    return EVAL_STAGES[idx + 1]


class EvaluationService:
    @staticmethod
    def voting_juries(thesis_id: int):
        """Terna efectiva: titulares activos o accesitarios que los sustituyen."""
        rows = (Jury.query.filter_by(thesis_id=thesis_id)
                .order_by(Jury.id.desc()).all())
        by_role = {}
        for jury in rows:
            if not is_active_jury(jury):
                continue
            effective_role = jury.effective_role
            if effective_role not in PRINCIPAL_JURY_ROLES:
                continue
            by_role.setdefault(effective_role, jury)
        return [by_role[role] for role in PRINCIPAL_JURY_ROLES if role in by_role]

    @staticmethod
    def voting_evaluations(thesis_id: int, stage: str):
        jury_ids = [j.id for j in EvaluationService.voting_juries(thesis_id)]
        if not jury_ids:
            return []
        return Evaluation.query.filter(
            Evaluation.jury_id.in_(jury_ids),
            Evaluation.eval_stage == stage,
        ).all()

    @staticmethod
    def effective_voting_evaluations(thesis_id: int, stage: str):
        """Votos de los titulares; en ternas incompletas usa todos los activos."""
        voting = EvaluationService.voting_juries(thesis_id)
        if len(voting) >= REQUIRED_VOTES:
            return EvaluationService.voting_evaluations(thesis_id, stage)
        return EvaluationService.get_by_thesis(thesis_id, stage=stage)

    @staticmethod
    def get_by_jury(jury_id: int, stage: str = None):
        q = Evaluation.query.filter_by(jury_id=jury_id)
        if stage:
            q = q.filter_by(eval_stage=stage)
        return q.first()

    @staticmethod
    def get_by_thesis(thesis_id: int, stage: str = None, active_only: bool = True):
        juries = Jury.query.filter_by(thesis_id=thesis_id).all()
        if active_only:
            juries = [j for j in juries if is_active_jury(j)]
        jury_ids = [j.id for j in juries]
        if not jury_ids:
            return []
        q = Evaluation.query.filter(Evaluation.jury_id.in_(jury_ids))
        if stage:
            q = q.filter_by(eval_stage=stage)
        return q.all()

    @staticmethod
    def get_by_id(evaluation_id: int):
        return Evaluation.query.get(evaluation_id)

    @staticmethod
    def start_evaluation(evaluation_id: int):
        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        jury = Jury.query.get(evaluation.jury_id)
        if not jury or not is_active_jury(jury):
            return None, "El jurado no tiene permiso activo para iniciar esta evaluación."
        if evaluation.status != "PENDIENTE":
            return None, "La evaluación ya fue iniciada."

        if EvaluationService.is_overdue(evaluation):
            return None, "El plazo de revisión venció; no es posible iniciar la evaluación."

        evaluation.status = "EN_CURSO"
        if evaluation.start_date is None:
            evaluation.start_date = datetime.utcnow()
        db.session.commit()
        return evaluation, None

    @staticmethod
    def is_overdue(evaluation, now: datetime = None) -> bool:
        """True si la evaluación ya superó su fecha límite."""
        if not evaluation or not evaluation.due_date:
            return False
        return (now or datetime.utcnow()) > evaluation.due_date

    @staticmethod
    def observation_edit_error(evaluation):
        """Precondiciones de edición de notas preliminares, sin reabrir dictámenes."""
        if not evaluation:
            return "Evaluación no encontrada."
        if evaluation.completed_date or evaluation.status in TERMINAL_EVAL_STATUSES:
            return "La evaluación ya está finalizada; no se pueden editar observaciones."
        if evaluation.status not in ("PENDIENTE", "EN_CURSO"):
            return "La evaluación no está abierta para registrar observaciones."
        if EvaluationService.is_overdue(evaluation):
            return "El plazo de revisión venció; no se pueden editar observaciones."
        jury = Jury.query.get(evaluation.jury_id)
        if not jury or not is_active_jury(jury):
            return "El jurado no tiene permiso activo para registrar observaciones."
        thesis = Thesis.query.get(jury.thesis_id) if jury else None
        if not thesis:
            return "El expediente asociado a la evaluación no existe."
        if ThesisStateMachine.is_terminal(thesis):
            return "El expediente ya está dictaminado; no admite observaciones."
        if evaluation.eval_stage != (thesis.current_stage or "PROYECTO"):
            return "Solo puede editar observaciones de la etapa actual."
        return None

    @staticmethod
    def can_remove_draft_observation(observation, evaluation):
        if not observation or not evaluation or observation.evaluation_id != evaluation.id:
            return False
        if EvaluationService.observation_edit_error(evaluation):
            return False
        if observation.status != "ACTIVA" or observation.eval_stage != evaluation.eval_stage:
            return False
        jury = Jury.query.get(evaluation.jury_id)
        stage = ThesisStage.query.filter_by(
            thesis_id=jury.thesis_id, code=evaluation.eval_stage,
        ).first()
        # Una reevaluación reutiliza la fila Evaluation. Las observaciones de
        # ciclos anteriores son historial, aunque la fila vuelva a PENDIENTE.
        dates = [d for d in (
            evaluation.start_date, stage.submitted_at if stage else None,
        ) if d is not None]
        return bool(dates and observation.created_at and observation.created_at >= max(dates))

    @staticmethod
    def add_observation(evaluation_id: int, description: str, page_number: int = None, line_number: int = None):
        evaluation = Evaluation.query.get(evaluation_id)
        error = EvaluationService.observation_edit_error(evaluation)
        if error:
            return None, error
        obs = Observation(
            evaluation_id=evaluation_id,
            description=description,
            page_number=page_number,
            line_number=line_number,
            eval_stage=evaluation.eval_stage
        )
        db.session.add(obs)

        # Guardar una nota NO es emitir dictamen. Mantener abierta la revisión
        # permite añadir más notas y cerrar con complete_evaluation().
        evaluation.status = "EN_CURSO"
        db.session.commit()
        return obs, None

    @staticmethod
    def complete_evaluation(evaluation_id: int, result: str, rubric: dict = None):
        if result not in ("APROBADO", "OBSERVADO", "RECHAZADO"):
            return None, "Resultado inválido. Use: APROBADO, OBSERVADO, RECHAZADO."

        evaluation = Evaluation.query.get(evaluation_id)
        if not evaluation:
            return None, "Evaluación no encontrada."
        if evaluation.status in TERMINAL_EVAL_STATUSES:
            return None, "La evaluación ya está finalizada y no puede modificarse."

        # Plazo normativo
        if EvaluationService.is_overdue(evaluation):
            days = STAGE_DEADLINE_DAYS.get(evaluation.eval_stage, 15)
            return None, (
                f"El plazo de {days} días hábiles venció el "
                f"{evaluation.due_date:%d/%m/%Y}. No se puede registrar el dictamen."
            )

        jury = Jury.query.get(evaluation.jury_id)
        if not jury or not is_active_jury(jury):
            return None, "El jurado no tiene permiso activo para emitir dictamen."
        thesis = Thesis.query.get(jury.thesis_id) if jury else None
        if not thesis:
            return None, "El expediente asociado a la evaluación no existe."
        if ThesisStateMachine.is_terminal(thesis):
            return None, "El expediente ya está dictaminado."

        voting_ids = {j.id for j in EvaluationService.voting_juries(thesis.id)}
        if len(voting_ids) == REQUIRED_VOTES and evaluation.jury_id not in voting_ids:
            return None, (
                "Este jurado es accesitario y no está habilitado "
                "como reemplazo de un titular."
            )

        # El informe firmado se exige para aprobar o rechazar. Si el dictamen
        # es "Observado", el expediente vuelve al tesista y no se cierra la etapa.
        if result in ("APROBADO", "RECHAZADO"):
            from backend.models.document import Document
            report_tag = f"jurado {evaluation.jury_id} {evaluation.eval_stage}".lower()
            signed_report = Document.query.filter_by(
                thesis_id=thesis.id,
                type="INFORME_JURADO",
            ).filter(Document.name.ilike(f"%{report_tag}%")).first()
            ext = (getattr(signed_report, 'file_path', '') or '').lower()
            if not signed_report or not ext.endswith((".pdf", ".doc", ".docx")):
                return None, "Debe adjuntar el informe firmado (PDF o Word) de esta etapa antes de enviar el dictamen."

        # Validar que no esté evaluando una etapa futura
        if EVAL_STAGE_ORDER.get(evaluation.eval_stage, 0) > EVAL_STAGE_ORDER.get(thesis.current_stage or 'PROYECTO', 0):
            return None, "No puede evaluar una etapa que aún no está activa."

        # Rúbrica para SUSTENTACION
        if evaluation.eval_stage == 'SUSTENTACION' and rubric:
            evaluation.rubric_dominio = rubric.get('dominio')
            evaluation.rubric_metodologia = rubric.get('metodologia')
            evaluation.rubric_defensa = rubric.get('defensa')
            scores = [s for s in [evaluation.rubric_dominio, evaluation.rubric_metodologia, evaluation.rubric_defensa] if s is not None]
            evaluation.rubric_total = sum(scores) / len(scores) if scores else None

        evaluation.status = result
        evaluation.completed_date = datetime.utcnow()

        # Lógica de avance de etapa
        outcome = EvaluationService._advance_thesis_stage(
            thesis, evaluation.eval_stage, result)
        db.session.commit()

        if outcome == "approved" and thesis.author and thesis.author.user_id:
            NotificationService.send(
                thesis.author.user_id,
                f"Los jurados aprobaron la etapa {evaluation.eval_stage} de "
                f"'{thesis.title}'. La siguiente etapa ya está habilitada."
            )
        elif outcome == "secretaria":
            EvaluationService._notify_secretaria(
                f"Los jurados concluyeron la revisión de '{thesis.title}' "
                f"({evaluation.eval_stage}) con observaciones o rechazo. "
                "Revise el dictamen y derive la subsanación al tesista."
            )
            if thesis.author and thesis.author.user_id:
                NotificationService.send(
                    thesis.author.user_id,
                    f"Su tesis '{thesis.title}' fue evaluada como: {result} "
                    f"(etapa {evaluation.eval_stage}). Secretaría revisará el dictamen."
                )

        return evaluation, None

    @staticmethod
    def _advance_thesis_stage(thesis, eval_stage: str, last_result: str):
        """Actualiza el estado del expediente y avanza de etapa si todos aprueban.

        Regla por etapa:
          * RECHAZADO → stage_status = RECHAZADO (un rechazo basta).
          * Si toda la terna terminó sin rechazos → APROBADO para esa etapa.
            Si era la etapa actual, avanza a la siguiente.
          * En cualquier otro caso → OBSERVADO (revisiones pendientes).
        """
        evaluations = EvaluationService.effective_voting_evaluations(thesis.id, eval_stage)
        statuses = [e.status for e in evaluations]
        all_done = bool(statuses) and all(s in TERMINAL_EVAL_STATUSES for s in statuses)
        if not all_done:
            thesis.stage_status = "EN_REVISION"
            # El aviso inicial se envía al crear las evaluaciones. Cuando un
            # dictamen llega antes que los demás, solo se recuerda a quienes
            # aún tienen una evaluación pendiente; el jurado que ya concluyó
            # no debe recibir un aviso contradictorio.
            notified_user_ids = set()
            for pending in evaluations:
                if pending.status not in ("PENDIENTE", "EN_CURSO"):
                    continue
                jury = Jury.query.get(pending.jury_id)
                teacher = jury.teacher if jury else None
                if not jury or not is_active_jury(jury) or not teacher or not teacher.user_id:
                    continue
                if teacher.user_id in notified_user_ids:
                    continue
                notified_user_ids.add(teacher.user_id)
                due = pending.due_date
                NotificationService.send(
                    teacher.user_id,
                    f"Evaluación pendiente del expediente '{thesis.title}' "
                    f"(etapa {eval_stage}). Plazo: "
                    f"{due.strftime('%d/%m/%Y') if due else 'por definir'}.",
                )
            return "pending"
        requires_correction = any(s in ("OBSERVADO", "RECHAZADO") for s in statuses)

        def go(target):
            if ThesisStateMachine.can_transition(thesis, target):
                ThesisStateMachine.transition(thesis, target)

        # Solo actualizar si la evaluación es de la etapa actual
        if eval_stage == (thesis.current_stage or 'PROYECTO'):
            stage_row = ThesisStage.query.filter_by(
                thesis_id=thesis.id, code=eval_stage).first()
            if requires_correction:
                thesis.stage_status = "OBSERVADO"
                go(THESIS_STATUS_OBSERVADO)
                if stage_row:
                    stage_row.status = "observado_secretaria"
                    stage_row.subsanacion_due_date = None
                    for evaluation in evaluations:
                        jury = Jury.query.get(evaluation.jury_id)
                        teacher = jury.teacher if jury else None
                        author_id = teacher.user_id if teacher else None
                        if not author_id:
                            continue
                        recent = [
                            obs for obs in evaluation.observations
                            if not stage_row.submitted_at
                            or not obs.created_at
                            or obs.created_at >= stage_row.submitted_at
                        ]
                        for obs in recent:
                            detail = obs.description
                            if obs.page_number:
                                detail += f" (pág. {obs.page_number})"
                            db.session.add(StageObservation(
                                thesis_stage_id=stage_row.id,
                                author_user_id=author_id,
                                author_role="JURADO",
                                category="dictamen",
                                content=detail,
                            ))
                        if evaluation.comments and not recent:
                            db.session.add(StageObservation(
                                thesis_stage_id=stage_row.id,
                                author_user_id=author_id,
                                author_role="JURADO",
                                category="dictamen",
                                content=evaluation.comments,
                            ))
                return "secretaria"

            thesis.stage_status = "APROBADO"
            if stage_row:
                stage_row.status = "completado"
                stage_row.completed_at = datetime.utcnow()
            next_stage = _next_stage(eval_stage)
            if next_stage:
                thesis.current_stage = next_stage
                thesis.stage_status = "EN_PROCESO"
                # Mantener sincronizada la etapa legada (remove legacy stage labels).
                thesis.stage = LEGACY_STAGE_NUMBER.get(next_stage, thesis.stage)
                next_row = ThesisStage.query.filter_by(
                    thesis_id=thesis.id, code=next_stage).first()
                if next_row and next_row.status == "pendiente":
                    next_row.status = "en_proceso"
            else:
                thesis.stage = LEGACY_STAGE_NUMBER.get(eval_stage, thesis.stage)
                go(THESIS_STATUS_APROBADO)
            return "approved"
        return "pending"

    @staticmethod
    def _create_stage_evaluations(thesis, stage: str):
        """Crea evaluaciones únicamente para los jurados activos (titulares/activados) en una nueva etapa."""
        days = STAGE_DEADLINE_DAYS.get(stage, 15)
        due_date = BusinessDaysService.calculate_due_date(date.today(), days)
        due_datetime = datetime.combine(due_date, datetime.max.time())

        voting = EvaluationService.voting_juries(thesis.id)
        active_juries = voting if len(voting) >= REQUIRED_VOTES else [
            j for j in thesis.juries if is_active_jury(j)
        ]
        created_juries = []
        for jury in active_juries:
            existing = Evaluation.query.filter_by(jury_id=jury.id, eval_stage=stage).first()
            if existing:
                continue
            eval_entry = Evaluation(
                jury_id=jury.id,
                eval_stage=stage,
                status="PENDIENTE",
                start_date=datetime.utcnow(),
                due_date=due_datetime
            )
            db.session.add(eval_entry)
            created_juries.append(jury)

        # Notificar solo a los jurados activos (los accesitarios en reserva no participan aún)
        for jury in created_juries:
            from backend.models.teacher import Teacher
            teacher = Teacher.query.get(jury.teacher_id)
            if teacher and teacher.user_id:
                stage_labels = {"PROYECTO": "Proyecto de Trabajo", "BORRADOR": "Borrador de Tesis", "SUSTENTACION": "Sustentación"}
                label = stage_labels.get(stage, stage)
                NotificationService.send(
                    teacher.user_id,
                    f"Nueva etapa disponible para evaluar: {label} de '{thesis.title}'. Plazo: {days} días hábiles."
                )
        return len(created_juries)

    @staticmethod
    def get_overdue_evaluations():
        from backend.services.deadline_service import DeadlineService
        return DeadlineService.overdue_evaluations()

    @staticmethod
    def get_status_summary(thesis_id: int, stage: str = None):
        evaluations = EvaluationService.get_by_thesis(thesis_id, stage=stage)
        summary = {
            "total": len(evaluations),
            "pendientes": sum(1 for e in evaluations if e.status == "PENDIENTE"),
            "en_curso": sum(1 for e in evaluations if e.status == "EN_CURSO"),
            "aprobados": sum(1 for e in evaluations if e.status == "APROBADO"),
            "observados": sum(1 for e in evaluations if e.status == "OBSERVADO"),
            "rechazados": sum(1 for e in evaluations if e.status == "RECHAZADO"),
        }
        return summary

    @staticmethod
    def can_evaluate_stage(thesis, stage: str) -> bool:
        """Verifica que la etapa anterior esté completamente aprobada."""
        idx = EVAL_STAGE_ORDER.get(stage, 0)
        if idx == 0:
            return True  # PROYECTO siempre se puede evaluar
        prev_stage = EVAL_STAGES[idx - 1]
        prev_evals = EvaluationService.effective_voting_evaluations(thesis.id, prev_stage)
        if not prev_evals:
            return False
        return all(e.status == "APROBADO" for e in prev_evals)

    @staticmethod
    def _notify_secretaria(message: str):
        from backend.models.role import Role
        from backend.models.user import User
        role = Role.query.filter_by(name="SECRETARIA").first()
        if not role:
            return
        for user in User.query.filter_by(role_id=role.id, is_active=True).all():
            NotificationService.send(user.id, message)
