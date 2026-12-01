"""Servicio de activación trazable de jurados accesitarios.

Regla de negocio:
  - El jurado se conforma inicialmente por 3 titulares (PRESIDENTE, SECRETARIO,
    VOCAL) y hasta 2 accesitarios en estado EN_RESERVA.
  - Mientras un accesitario está EN_RESERVA, no evalúa ni accede a los
    archivos del expediente.
  - Si uno de los 3 titulares incumple (vencimiento de plazo sin dictamen,
    rechazo de designación o causal formal registrada por Secretaría), recién
    se le da paso a uno de los accesitarios disponibles:
      1) El titular incumplido pasa a estado INCUMPLIDO (o conserva RECHAZADO).
      2) El accesitario asume el rol del titular sustituido, pasa a ASIGNADO
         con registro de trazabilidad (`replaces_jury_id`, `substituted_role`,
         `activated_at`, `activation_reason`).
      3) Se crea su evaluación en la etapa activa y desde ese momento el
         sistema le habilita el expediente y la carga/descarga de archivos.
"""
from datetime import date, datetime

from backend.extensions import db
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.thesis_stage import StageEvent
from backend.services.audit_service import AuditService
from backend.services.business_days_service import BusinessDaysService
from backend.services.notification_service import NotificationService
from backend.services.thesis_state_machine import ThesisStateMachine
from backend.utils.access_control import is_active_jury
from backend.utils.constants import (
    JURY_ROLE_ACCESITARIO,
    STAGE_DEADLINE_DAYS,
    TITULAR_JURY_ROLES,
)


class JuryActivationError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def _is_overdue_eval(evaluation: Evaluation, now: datetime) -> bool:
    if not evaluation or not evaluation.due_date:
        return False
    return evaluation.status in ('PENDIENTE', 'EN_CURSO') and now > evaluation.due_date


class JuryActivationService:
    @staticmethod
    def activate_accesitario(
        titular_jury_id: int,
        accesitario_jury_id: int = None,
        reason: str = None,
        actor_user=None,
        actor_role: str = None,
    ) -> dict:
        """Da paso a un accesitario EN_RESERVA para reemplazar a un titular que incumplió."""
        now = datetime.utcnow()
        titular = Jury.query.get(titular_jury_id)
        if not titular:
            raise JuryActivationError('El miembro del jurado indicado no existe.', 404)

        thesis = Thesis.query.get(titular.thesis_id)
        if not thesis:
            raise JuryActivationError('Expediente asociado no encontrado.', 404)
        if ThesisStateMachine.is_terminal(thesis):
            raise JuryActivationError('El expediente ya está cerrado; no admite activación de accesitarios.', 409)

        titular_st = (titular.status or '').upper()
        if titular_st == 'EN_RESERVA':
            raise JuryActivationError('No puede sustituir a un accesitario que aún está en reserva.', 400)
        if titular_st in ('INCUMPLIDO', 'SUSTITUIDO'):
            raise JuryActivationError('Este jurado ya fue sustituido por un accesitario.', 409)

        effective_role = (titular.substituted_role or titular.role or '').upper()
        if effective_role not in TITULAR_JURY_ROLES:
            raise JuryActivationError(
                'Solo se puede activar un accesitario para reemplazar a un jurado titular '
                '(Presidente, Secretario o Vocal).',
                400,
            )

        current_stage = getattr(thesis, 'current_stage', None) or 'PROYECTO'
        titular_eval = Evaluation.query.filter_by(
            jury_id=titular.id, eval_stage=current_stage
        ).first()
        if titular_eval and titular_eval.status in ('APROBADO', 'RECHAZADO'):
            raise JuryActivationError(
                f'El jurado ya emitió dictamen final ({titular_eval.status}) en la etapa {current_stage}.',
                409,
            )

        overdue = _is_overdue_eval(titular_eval, now)
        clean_reason = (reason or '').strip()
        if titular_st != 'RECHAZADO' and not overdue and not clean_reason:
            raise JuryActivationError(
                'Indique el motivo de incumplimiento o espere al vencimiento del plazo para dar paso al accesitario.',
                400,
            )

        if not clean_reason:
            if titular_st == 'RECHAZADO':
                clean_reason = 'Rechazo de designación por el jurado titular'
            elif overdue:
                clean_reason = f'Vencimiento del plazo de revisión en etapa {current_stage} sin dictamen'
            else:
                clean_reason = 'Incumplimiento registrado por Secretaría'

        # Buscar accesitario disponible EN_RESERVA en el mismo expediente
        q = Jury.query.filter_by(
            thesis_id=thesis.id,
            role=JURY_ROLE_ACCESITARIO,
            status='EN_RESERVA',
        ).order_by(Jury.id.asc())

        if accesitario_jury_id is not None:
            accesitario = q.filter(Jury.id == int(accesitario_jury_id)).first()
            if not accesitario:
                raise JuryActivationError(
                    'El accesitario seleccionado no está disponible en reserva para este expediente.',
                    409,
                )
        else:
            accesitario = q.first()
            if not accesitario:
                raise JuryActivationError(
                    'No hay jurados accesitarios disponibles en reserva para este expediente.',
                    409,
                )

        # 1. Marcar al titular como incumplido (conservar RECHAZADO si ya rechazó)
        if titular_st != 'RECHAZADO':
            titular.status = 'INCUMPLIDO'

        # 2. Activar al accesitario con el cargo titular vacante
        accesitario.status = 'ASIGNADO'
        accesitario.replaces_jury_id = titular.id
        accesitario.substituted_role = effective_role
        accesitario.activated_at = now
        accesitario.activation_reason = clean_reason

        # 3. Crear o habilitar la evaluación de la etapa actual para el accesitario
        days = BusinessDaysService.get_business_days_deadline() or STAGE_DEADLINE_DAYS.get(current_stage, 15)
        due_date = BusinessDaysService.calculate_due_date(date.today(), days)
        due_datetime = datetime.combine(due_date, datetime.max.time())

        acc_eval = Evaluation.query.filter_by(
            jury_id=accesitario.id, eval_stage=current_stage
        ).first()
        if not acc_eval:
            acc_eval = Evaluation(
                jury_id=accesitario.id,
                eval_stage=current_stage,
                status='PENDIENTE',
                start_date=now,
                due_date=due_datetime,
            )
            db.session.add(acc_eval)
        else:
            acc_eval.status = 'PENDIENTE'
            acc_eval.start_date = now
            acc_eval.due_date = due_datetime
            acc_eval.completed_date = None

        # Si el expediente quedó en OBSERVADO solo por el titular sustituido, revisar si retorna a EN_REVISION
        active_evals = [
            Evaluation.query.filter_by(jury_id=j.id, eval_stage=current_stage).first()
            for j in thesis.juries
            if j.id != titular.id and is_active_jury(j)
        ]
        still_observed = any(e and e.status == 'OBSERVADO' for e in active_evals)
        if not still_observed and getattr(thesis, 'stage_status', None) == 'OBSERVADO':
            thesis.stage_status = 'EN_REVISION'
            if ThesisStateMachine.can_transition(thesis, 'EN_REVISION'):
                ThesisStateMachine.transition(thesis, 'EN_REVISION')

        titular_teacher = Teacher.query.get(titular.teacher_id)
        acc_teacher = Teacher.query.get(accesitario.teacher_id)
        titular_name = (
            f"{titular_teacher.user.first_name} {titular_teacher.user.last_name}".strip()
            if titular_teacher and titular_teacher.user else f"Jurado #{titular.id}"
        )
        acc_name = (
            f"{acc_teacher.user.first_name} {acc_teacher.user.last_name}".strip()
            if acc_teacher and acc_teacher.user else f"Accesitario #{accesitario.id}"
        )

        # Evento en línea de tiempo del expediente
        db.session.add(StageEvent(
            thesis_id=thesis.id,
            actor_user_id=getattr(actor_user, 'id', None),
            actor_role=actor_role or 'SECRETARIA',
            event_type='accesitario_activado',
            description=(
                f"Se dio paso al accesitario {acc_name} en reemplazo de {titular_name} "
                f"(cargo {effective_role}) en etapa {current_stage}. Motivo: {clean_reason}."
            ),
        ))

        db.session.commit()

        # Notificaciones
        if acc_teacher and acc_teacher.user_id:
            NotificationService.send(
                acc_teacher.user_id,
                f"Se le ha dado paso como jurado ({effective_role}) en reemplazo de {titular_name} "
                f"para '{thesis.title}'. Ya tiene habilitados los archivos del expediente (plazo: {days} días hábiles)."
            )
        if titular_teacher and titular_teacher.user_id:
            NotificationService.send(
                titular_teacher.user_id,
                f"Su participación en '{thesis.title}' ({effective_role}) fue sustituida por incumplimiento ({clean_reason})."
            )
        if thesis.author and thesis.author.user_id:
            NotificationService.send(
                thesis.author.user_id,
                f"En su tesis '{thesis.title}' se activó al jurado accesitario {acc_name} como {effective_role}."
            )

        AuditService.log(
            f"Accesitario {acc_name} (Jury #{accesitario.id}) activado en reemplazo de "
            f"{titular_name} (Jury #{titular.id}, {effective_role}) en tesis ID {thesis.id}",
            entity_type='JURY',
            entity_id=accesitario.id,
        )

        return {
            "message": f"Se dio paso a {acc_name} como {effective_role} y se le habilitaron los archivos del expediente.",
            "thesis_id": thesis.id,
            "stage": current_stage,
            "replaced_jury": {
                "id": titular.id,
                "teacher_name": titular_name,
                "role": effective_role,
                "status": titular.status,
            },
            "activated_jury": {
                "id": accesitario.id,
                "teacher_id": accesitario.teacher_id,
                "teacher_name": acc_name,
                "role": accesitario.role,
                "substituted_role": accesitario.substituted_role,
                "status": accesitario.status,
                "activated_at": accesitario.activated_at.strftime("%Y-%m-%d %H:%M"),
                "activation_reason": accesitario.activation_reason,
                "evaluation_id": acc_eval.id,
            },
        }
