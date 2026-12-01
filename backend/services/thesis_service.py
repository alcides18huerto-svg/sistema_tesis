from datetime import datetime
from backend.models.thesis import Thesis
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.teacher import Teacher
from backend.services.business_days_service import BusinessDaysService
from backend.services.notification_service import NotificationService
from backend.services.thesis_state_machine import ThesisStateError, ThesisStateMachine
from backend.utils.constants import JURY_ROLE_ACCESITARIO, THESIS_STATUS_EN_REVISION
from backend.extensions import db

class ThesisService:
    @staticmethod
    def get_all():
        return Thesis.query.order_by(Thesis.submission_date.desc()).all()

    @staticmethod
    def get_by_id(thesis_id: int):
        return Thesis.query.get(thesis_id)

    @staticmethod
    def assign_juries(thesis_id: int, president_id: int = None, secretary_id: int = None, vocal_id: int = None, juries_list: list = None):
        """
        Asigna la comisión o terna de jurados (cantidad manual y flexible: 1, 2, 3, 6, etc.)
        e inicializa el plazo normativo de 15 días hábiles.
        """
        thesis = Thesis.query.get_or_404(thesis_id)
        
        # La terna solo puede crearse en un expediente apto para revisión.
        if not ThesisStateMachine.can_transition(thesis, THESIS_STATUS_EN_REVISION):
            raise ThesisStateError(
                "El expediente no admite la designación de terna en su estado actual",
                current=ThesisStateMachine.current_status(thesis),
                target=THESIS_STATUS_EN_REVISION,
            )

        # El cómputo de 15 días hábiles empieza al asignar la terna.
        assigned_at = datetime.utcnow()
        due_date = BusinessDaysService.calculate_due_date(
            assigned_at.date(), BusinessDaysService.get_business_days_deadline())
        due_datetime = datetime.combine(due_date, datetime.max.time())

        if not juries_list:
            juries_list = []
            if president_id:
                juries_list.append({"teacher_id": president_id, "role": "PRESIDENTE"})
            if secretary_id:
                juries_list.append({"teacher_id": secretary_id, "role": "SECRETARIO"})
            if vocal_id:
                juries_list.append({"teacher_id": vocal_id, "role": "VOCAL"})

        created_juries = []
        for item in juries_list:
            if isinstance(item, dict):
                teacher_id = item.get('teacher_id')
                role_name = (item.get('role') or 'JURADO').strip().upper()
            else:
                teacher_id, role_name = item[0], (item[1] or 'JURADO').strip().upper()

            if not teacher_id:
                continue

            if role_name in ('ACCESITARIO_1', 'ACCESITARIO_2'):
                role_name = JURY_ROLE_ACCESITARIO

            is_accesitario = (role_name == JURY_ROLE_ACCESITARIO)

            jury = Jury(
                thesis_id=thesis.id,
                teacher_id=int(teacher_id),
                role=role_name or "JURADO",
                # Accesitarios quedan EN_RESERVA: no ven archivos ni evalúan hasta ser activados.
                status="EN_RESERVA" if is_accesitario else "ASIGNADO"
            )
            db.session.add(jury)
            db.session.flush()

            if not is_accesitario:
                # Crear evaluación asociada para la etapa PROYECTO (15 días hábiles) solo a titulares activos
                eval_entry = Evaluation(
                    jury_id=jury.id,
                    eval_stage="PROYECTO",
                    status="PENDIENTE",
                    start_date=assigned_at,
                    due_date=due_datetime
                )
                db.session.add(eval_entry)

                # Notificar al docente titular
                teacher = Teacher.query.get(teacher_id)
                if teacher and teacher.user_id:
                    NotificationService.send(
                        teacher.user_id,
                        f"Ha sido designado como {role_name} para evaluar la tesis '{thesis.title}'. Plazo: 15 días hábiles."
                    )

            created_juries.append(jury)

        ThesisStateMachine.transition(thesis, THESIS_STATUS_EN_REVISION)
        db.session.commit()
        return created_juries

