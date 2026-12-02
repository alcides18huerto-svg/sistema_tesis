from datetime import datetime
from backend.models.thesis import Thesis
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.teacher import Teacher
from backend.services.business_days_service import BusinessDaysService
from backend.services.notification_service import NotificationService
from backend.services.thesis_state_machine import ThesisStateError, ThesisStateMachine
from backend.utils.constants import (
    JURY_ACCESITARIO_SLOTS,
    JURY_ROLE_ACCESITARIO,
    JURY_ROLE_ACCESITARIO_1,
    JURY_ROLE_ACCESITARIO_2,
    JURY_ROLE_AUDITOR,
    JURY_ROLE_AUXILIAR,
    THESIS_TOTAL_JURIES_COUNT,
    THESIS_STATUS_EN_REVISION,
    TITULAR_JURY_ROLES,
)
from backend.extensions import db

class ThesisService:
    @staticmethod
    def normalize_jury_assignment(juries_list: list) -> list:
        """Valida y normaliza la designación manual de la terna.

        Esta validación vive en el servicio, además del endpoint, para impedir
        que una integración interna o cliente antiguo cree integrantes activos
        AUXILIAR/AUDITOR o una composición distinta de 3 titulares y 2
        accesitarios numerados.
        """
        if not isinstance(juries_list, list):
            raise ValueError("La lista de jurados debe ser un arreglo.")

        legacy_slots = {
            JURY_ROLE_AUXILIAR: 1,
            JURY_ROLE_AUDITOR: 2,
        }
        normalized = []
        claimed_slots = set()

        for index, item in enumerate(juries_list, start=1):
            if isinstance(item, dict):
                raw_teacher_id = item.get("teacher_id")
                raw_role = item.get("role")
                supplied_slot = item.get("reserve_slot")
            elif isinstance(item, (tuple, list)) and len(item) >= 2:
                raw_teacher_id, raw_role = item[0], item[1]
                supplied_slot = item[2] if len(item) >= 3 else None
            else:
                raise ValueError(f"El integrante {index} no tiene un formato válido.")

            if isinstance(raw_teacher_id, bool):
                raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")
            try:
                teacher_id = int(raw_teacher_id)
            except (TypeError, ValueError):
                raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")
            if teacher_id <= 0:
                raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")

            role_name = str(raw_role or "").strip().upper()
            reserve_slot = None
            if role_name == JURY_ROLE_ACCESITARIO_1:
                role_name, reserve_slot = JURY_ROLE_ACCESITARIO, 1
            elif role_name == JURY_ROLE_ACCESITARIO_2:
                role_name, reserve_slot = JURY_ROLE_ACCESITARIO, 2
            elif role_name in legacy_slots:
                # Compatibilidad segura: los cargos heredados nunca vuelven a
                # ser evaluadores activos.
                role_name, reserve_slot = JURY_ROLE_ACCESITARIO, legacy_slots[role_name]
            elif role_name == JURY_ROLE_ACCESITARIO:
                if supplied_slot in (None, ""):
                    reserve_slot = next(
                        (slot for slot in JURY_ACCESITARIO_SLOTS if slot not in claimed_slots),
                        None,
                    )
                else:
                    try:
                        reserve_slot = int(supplied_slot)
                    except (TypeError, ValueError):
                        raise ValueError("La posición del accesitario debe ser 1 o 2.")
            elif role_name not in TITULAR_JURY_ROLES:
                raise ValueError(
                    "El cargo debe ser Presidente, Secretario, Vocal, "
                    "Accesitario 1 o Accesitario 2."
                )

            if role_name == JURY_ROLE_ACCESITARIO:
                if reserve_slot not in JURY_ACCESITARIO_SLOTS:
                    raise ValueError("La posición del accesitario debe ser 1 o 2.")
                claimed_slots.add(reserve_slot)

            normalized.append({
                "teacher_id": teacher_id,
                "role": role_name,
                "reserve_slot": reserve_slot if role_name == JURY_ROLE_ACCESITARIO else None,
            })

        if len(normalized) != THESIS_TOTAL_JURIES_COUNT:
            raise ValueError(
                "La terna debe tener exactamente 5 integrantes: Presidente, Secretario, "
                "Vocal, Accesitario 1 y Accesitario 2."
            )

        teacher_ids = [item["teacher_id"] for item in normalized]
        if len(set(teacher_ids)) != THESIS_TOTAL_JURIES_COUNT:
            raise ValueError("Ningún jurado puede ocupar dos cargos en la misma terna.")

        titular_roles = [
            item["role"] for item in normalized
            if item["role"] in TITULAR_JURY_ROLES
        ]
        if len(titular_roles) != len(TITULAR_JURY_ROLES) or set(titular_roles) != set(TITULAR_JURY_ROLES):
            raise ValueError(
                "Debe asignar una sola vez los cargos de Presidente, Secretario y Vocal."
            )

        reserve_slots = [
            item["reserve_slot"] for item in normalized
            if item["role"] == JURY_ROLE_ACCESITARIO
        ]
        if sorted(reserve_slots) != list(JURY_ACCESITARIO_SLOTS):
            raise ValueError("Debe asignar exactamente Accesitario 1 y Accesitario 2.")
        return normalized

    @staticmethod
    def get_all():
        return Thesis.query.order_by(Thesis.submission_date.desc()).all()

    @staticmethod
    def get_by_id(thesis_id: int):
        return Thesis.query.get(thesis_id)

    @staticmethod
    def assign_juries(thesis_id: int, president_id: int = None, secretary_id: int = None, vocal_id: int = None, juries_list: list = None):
        """
        Asigna exactamente 3 titulares y 2 accesitarios en reserva e inicializa
        el plazo normativo de 15 días hábiles de los titulares.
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

        juries_list = ThesisService.normalize_jury_assignment(juries_list)

        created_juries = []
        for item in juries_list:
            if isinstance(item, dict):
                teacher_id = item.get('teacher_id')
                role_name = (item.get('role') or '').strip().upper()
                reserve_slot = item.get('reserve_slot')
            else:
                teacher_id, role_name = item[0], (item[1] or '').strip().upper()
                reserve_slot = None

            is_accesitario = (role_name == JURY_ROLE_ACCESITARIO)

            jury = Jury(
                thesis_id=thesis.id,
                teacher_id=int(teacher_id),
                role=role_name,
                # Accesitarios quedan EN_RESERVA: no ven archivos ni evalúan hasta ser activados.
                status="EN_RESERVA" if is_accesitario else "ASIGNADO",
                reserve_slot=reserve_slot,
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

