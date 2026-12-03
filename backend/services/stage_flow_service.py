"""Servicio del Flujo de Etapas Dinámico (3 etapas).

Regla central: una etapa solo pasa a `completado` con aprobación del
asesor/jurado y visto bueno de Secretaría; al completarse, la siguiente
pasa automáticamente de `pendiente` a `en_proceso`. El tesista nunca
puede saltar etapas: `submit` exige etapa `en_proceso` y PDF cargado.
"""
from datetime import date, datetime
from backend.extensions import db
from backend.models.thesis_stage import STAGE_DEFS, STAGE_REQUIRED_DOCS, ThesisStage, StageObservation, StageEvent
from backend.models.document import Document
from backend.models.notification import Notification
from backend.models.student import Student
from backend.models.thesis import Thesis
from backend.services.audit_service import AuditService
from backend.services.thesis_state_machine import ThesisStateMachine, ThesisStateError


class StageFlowError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status


class StageFlowService:
    @staticmethod
    def ensure_stages(thesis):
        stages = ThesisStage.query.filter_by(thesis_id=thesis.id).order_by(ThesisStage.order_index).all()
        legacy = getattr(thesis, "stage", 1) or 1
        project_approved = (
            (getattr(thesis, "status", "") or "").upper() == "APROBADO"
            and legacy <= 2
        )
        if stages:
            project = next((stage for stage in stages if stage.order_index == 1), None)
            draft = next((stage for stage in stages if stage.order_index == 2), None)
            # Compatibilidad: los borradores que quedaron esperando una
            # autorización de Secretaría se liberan a los titulares, pues esta
            # etapa se envía directamente al jurado al completar sus requisitos.
            for stage in stages:
                if (stage.code == "BORRADOR"
                        and stage.status == "pendiente_secretaria"
                        and stage.submitted_at):
                    from backend.services.evaluation_service import EvaluationService
                    voting = EvaluationService.voting_juries(thesis.id)
                    if len(voting) == 3:
                        EvaluationService._create_stage_evaluations(thesis, stage.code)
                        stage.status = "en_revision"
                        thesis.current_stage = stage.code
                        thesis.stage_status = "EN_REVISION"
                        if ThesisStateMachine.can_transition(thesis, "EN_REVISION"):
                            ThesisStateMachine.transition(thesis, "EN_REVISION")
                        StageFlowService._event(
                            thesis.id, stage.id, None, "SISTEMA",
                            "borrador_enviado_directo_jurado",
                            "Borrador habilitado para los tres jurados activos",
                        )
                # Sustentación ya no requiere autorización previa. Si quedó
                # retenida por la regla anterior, se reabre para que el tesista
                # la envíe directamente al jurado.
                if (stage.code == "SUSTENTACION"
                        and stage.status == "pendiente_secretaria"):
                    stage.status = "en_proceso"
                    stage.submitted_at = None
                    thesis.current_stage = stage.code
                    thesis.stage_status = "EN_PROCESO"
            if project and (legacy >= 3 or project_approved) and project.status in ("pendiente", "en_proceso"):
                project.status = "completado"
                project.completed_at = project.completed_at or thesis.approval_date or datetime.utcnow()
            if project_approved and draft and draft.status == "pendiente":
                draft.status = "en_proceso"
            return stages
        created = []
        for order, code, name, legacy_stage in STAGE_DEFS:
            status = "en_proceso" if order == 1 else "pendiente"
            # Sincroniza con el stage legacy (1-6) si la tesis ya avanzó.
            if order == 1 and (legacy >= 3 or project_approved):
                status = "completado"
            elif legacy >= legacy_stage and order > 1:
                status = "completado" if legacy > legacy_stage else "en_proceso"
            elif order == 2 and project_approved:
                status = "en_proceso"
            s = ThesisStage(thesis_id=thesis.id, code=code, name=name,
                            order_index=order, status=status)
            db.session.add(s)
            created.append(s)
        db.session.flush()
        StageFlowService._event(thesis.id, None, None, None, "flujo_inicializado",
                                "Flujo de etapas inicializado (Proyecto → Borrador → Sustentación)")
        return created

    @staticmethod
    def ensure_thesis_for_student(student):
        """Crea el expediente base de un tesista nuevo.

        Los tesistas dados de alta desde Administración solo tenían perfil de
        estudiante: sin tesis, las vistas de etapas se quedaban en 'Cargando…'.
        El expediente se crea con la Etapa 1 abierta y las demás bloqueadas;
        `ensure_stages` se encarga de abrir la siguiente al completar la anterior.
        """
        if not student:
            return None
        t = Thesis.query.filter_by(student_id=student.id).order_by(
            Thesis.submission_date.desc()).first()
        if t:
            return t

        now = datetime.utcnow()
        t = Thesis(
            student_id=student.id,
            title="Proyecto de tesis (pendiente de registro)",
            status="REGISTRADO",
            stage=1,
            current_stage="PROYECTO",
            stage_status="EN_REVISION",
            formal_review_status="PENDIENTE",
            submission_date=now,
        )
        db.session.add(t)
        db.session.flush()
        t.expediente_code = f"EXP-{now.year}-{str(t.id).zfill(3)}"
        t.cut_code = f"CUT-{now.year}-{str(t.id).zfill(4)}"
        StageFlowService.ensure_stages(t)
        return t

    @staticmethod
    def _event(thesis_id, stage_id, user_id, role, event_type, description):
        db.session.add(StageEvent(thesis_id=thesis_id, thesis_stage_id=stage_id,
                                  actor_user_id=user_id, actor_role=role,
                                  event_type=event_type, description=description))

    @staticmethod
    def _notify(user_ids, message):
        for uid in set(u for u in user_ids if u):
            db.session.add(Notification(user_id=uid, message=message[:255]))

    @staticmethod
    def _student_user_id(thesis):
        st = Student.query.get(thesis.student_id)
        return st.user_id if st else None

    @staticmethod
    def _secretaria_user_ids():
        """Usuarios activos que pueden autorizar envíos de etapa."""
        from backend.models.role import Role
        from backend.models.user import User
        role = Role.query.filter_by(name="SECRETARIA").first()
        if not role:
            return []
        return [
            user.id for user in User.query.filter_by(
                role_id=role.id, is_active=True).all()
        ]

    @staticmethod
    def _sync_thesis(thesis, stage):
        legacy = {s[0]: s[3] for s in STAGE_DEFS}[stage.order_index]
        thesis.stage = legacy
        try:
            target = {"PROYECTO": "EN_REVISION", "BORRADOR": "EN_REVISION",
                      "SUSTENTACION": "APROBADO"}[stage.code]
            if ThesisStateMachine.can_transition(thesis, target):
                ThesisStateMachine.transition(thesis, target)
        except ThesisStateError:
            pass

    @staticmethod
    def _thesis_documents(thesis):
        return Document.query.filter_by(thesis_id=thesis.id).all()

    @staticmethod
    def _stage_documents(thesis, stage):
        """Documentos que pertenecen a la etapa evaluada.

        Solo se consideran los documentos vinculados explícitamente a esta
        etapa y, por compatibilidad, los antiguos que no tienen etapa asignada
        (``thesis_stage_id`` nulo). Nunca se mezclan documentos de otras etapas:
        cada etapa exige sus propias cargas.
        """
        if stage is None:
            return None
        docs = list(stage.documents or [])
        allowed_types = {(t or '').upper() for t, _label, _optional
                         in STAGE_REQUIRED_DOCS.get(stage.code, [])}
        if stage.code == "PROYECTO":
            allowed_types.update({"PDF_TESIS", "WORD_TESIS"})
        legacy = [
            d for d in Document.query.filter_by(
                thesis_id=thesis.id, thesis_stage_id=None).all()
            if (d.type or '').upper() in allowed_types
            and (stage.code == "PROYECTO" or (d.type or '').upper() != "FUT")
        ]
        return docs + legacy

    @staticmethod
    def _checklist(thesis, stage):
        """Checklist de documentos requeridos de la etapa según los documentos
        ya subidos al expediente (por tipo). Los opcionales no bloquean."""
        required = STAGE_REQUIRED_DOCS.get(stage.code, [])
        # Cada etapa evalúa únicamente sus propios documentos (más los legados
        # sin etapa asignada), evitando que los archivos de la Etapa 1 cuenten
        # como cargados en la Etapa 2 o 3.
        docs = StageFlowService._stage_documents(thesis, stage)
        types_present = {(d.type or '').upper() for d in docs}
        items = []
        missing = []
        # Al subsanar, el proyecto/borrador corregido y la matriz de
        # levantamiento dejan de ser opcionales: son la subsanación misma.
        subsanando = stage.status == "observado"
        for doc_type, label, optional in required:
            es_subsanacion = doc_type.endswith("_CORREGIDO") or doc_type == "MATRIZ_LEVANTAMIENTO"
            required_now = (not optional) or (subsanando and es_subsanacion)
            uploaded = doc_type.upper() in types_present
            items.append({"type": doc_type, "label": label,
                          "optional": not required_now, "uploaded": uploaded})
            if not uploaded and required_now:
                missing.append(label)
        return {"items": items, "missing": missing, "complete": not missing}

    @staticmethod
    def _doc_payload(d):
        return {"id": d.id, "name": d.name, "type": d.type,
                "file_path": (d.file_path or "").replace("\\", "/").split("/")[-1],
                "thesis_stage_id": d.thesis_stage_id,
                "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else None}

    @staticmethod
    def _juries_payload(thesis):
        """Terna del expediente (titulares + accesitarios con estado de activación)."""
        from backend.utils.access_control import is_active_jury
        rows = []
        for j in thesis.juries:
            teacher = j.teacher
            user = teacher.user if teacher else None
            rows.append({
                "id": j.id,
                "role": j.role,
                "effective_role": j.effective_role,
                "status": j.status,
                "is_active": is_active_jury(j),
                "replaces_jury_id": getattr(j, "replaces_jury_id", None),
                "substituted_role": getattr(j, "substituted_role", None),
                "reserve_slot": getattr(j, "reserve_slot", None),
                "activated_at": j.activated_at.strftime("%Y-%m-%d %H:%M") if getattr(j, "activated_at", None) else None,
                "activation_reason": getattr(j, "activation_reason", None),
                "teacher_id": j.teacher_id,
                "name": (f"{user.first_name} {user.last_name}".strip() if user else "—"),
                "category": teacher.category if teacher else None,
            })
        return rows

    @staticmethod
    def _stage_deadline(thesis, stage_code):
        """Plazo normativo de 15 días hábiles de la etapa (para la UI).

        El semáforo solo aplica cuando el tesista ya envió la etapa a
        revisión: una terna designada antes de la presentación no debe
        arrancar el conteo de días hábiles.
        """
        from backend.models.evaluation import Evaluation
        from backend.services.evaluation_service import EvaluationService
        from backend.services.business_days_service import BusinessDaysService
        stage = ThesisStage.query.filter_by(thesis_id=thesis.id, code=stage_code).first()
        if stage is None or stage.submitted_at is None:
            return None
        evaluations = EvaluationService.get_by_thesis(thesis.id, stage=stage_code)
        if not evaluations:
            return None
        dues = [e.due_date for e in evaluations if e.due_date]
        if not dues:
            return None
        due = min(dues)
        info = BusinessDaysService.business_day_status(due.date())
        info.update({
            "due_datetime": due.strftime("%Y-%m-%d %H:%M"),
            "plazo_dias_habiles": BusinessDaysService.get_business_days_deadline(),
            "stage": stage_code,
        })
        return info

    @staticmethod
    def _subsanacion_deadline(stage):
        """Plazo de 15 días hábiles del tesista, iniciado en la observación."""
        from backend.services.business_days_service import BusinessDaysService
        if stage.status != "observado" or not stage.subsanacion_due_date:
            return None
        info = BusinessDaysService.business_day_status(stage.subsanacion_due_date.date())
        info.update({
            "due_datetime": stage.subsanacion_due_date.strftime("%Y-%m-%d %H:%M"),
            "plazo_dias_habiles": BusinessDaysService.get_business_days_deadline(),
            "stage": stage.code,
            "tipo": "subsanacion",
        })
        return info

    @staticmethod
    def get_flow(thesis):
        stages = StageFlowService.ensure_stages(thesis)
        db.session.commit() if db.session.new or db.session.dirty else None
        completed = sum(1 for s in stages if s.status == "completado")
        current = next((s for s in stages if s.status != "completado"), None)
        thesis_docs = StageFlowService._thesis_documents(thesis)

        stages_payload = []
        current_payload = None
        for s in stages:
            payload = s.to_dict(checklist=StageFlowService._checklist(thesis, s))
            payload["deadline"] = StageFlowService._stage_deadline(thesis, s.code)
            payload["deadline_subsanacion"] = StageFlowService._subsanacion_deadline(s)
            stages_payload.append(payload)
            if current is not None and s.id == current.id:
                current_payload = payload
        from backend.services.student_history_service import StudentHistoryService
        from backend.utils import academic_config
        members = StudentHistoryService._members(thesis)
        return {
            "thesis": {"id": thesis.id, "title": thesis.title, "status": thesis.status,
                       "stage": getattr(thesis, "stage", 1),
                       "cut_code": thesis.cut_code, "expediente_code": thesis.expediente_code,
                       "advisor_name": thesis.advisor_name,
                       "program_type": getattr(thesis, "program_type", None),
                       **academic_config.public_config(
                           getattr(thesis, "program_type", None),
                           academic_line=getattr(thesis, "academic_line", None),
                       ),
                       "members": members,
                       "fut": thesis.fut_to_dict(),
                       "modality": "GRUPAL" if (thesis.extra_members or []) else "INDIVIDUAL",
                       "juries": StageFlowService._juries_payload(thesis),
                       "documents": [StageFlowService._doc_payload(d) for d in thesis_docs]},
            "stages": stages_payload,
            "progress_percent": round(completed / len(stages) * 100) if stages else 0,
            "current_stage": current_payload,
            "events": [e.to_dict() for e in StageEvent.query.filter_by(thesis_id=thesis.id)
                       .order_by(StageEvent.created_at.desc()).limit(50).all()],
        }

    @staticmethod
    def _get_stage(thesis_id, stage_id):
        s = ThesisStage.query.filter_by(id=stage_id, thesis_id=thesis_id).first()
        if not s:
            raise StageFlowError("Etapa no encontrada para este expediente", 404)
        return s

    @staticmethod
    def submit(thesis, stage, user, role):
        if stage.status == "completado":
            raise StageFlowError("Esta etapa ya está completada")
        if stage.status != "en_proceso" and stage.status != "observado":
            raise StageFlowError("Solo puede enviarse la etapa activa (en_proceso). "
                                 "Complete la etapa anterior primero.", 409)
        checklist = StageFlowService._checklist(thesis, stage)
        if not checklist["complete"]:
            faltan = ", ".join(checklist["missing"])
            raise StageFlowError(f"Faltan documentos requeridos para enviar a revisión: {faltan}", 400)
        if not stage.documents and not StageFlowService._thesis_documents(thesis):
            raise StageFlowError("Debe subir al menos un PDF antes de enviar a revisión", 400)
        if (stage.status == "observado" and stage.subsanacion_due_date
                and datetime.utcnow() > stage.subsanacion_due_date):
            raise StageFlowError(
                "Venció el plazo de 15 días hábiles para subsanar. "
                "Solicite una prórroga a Secretaría.", 409)
        is_subsanacion = stage.status == "observado"
        stage.submitted_at = datetime.utcnow()
        stage.subsanacion_due_date = None

        # La Etapa 1 llega a Secretaría para que asigne la terna. El Borrador
        # va directamente a los tres jurados activos; una subsanación de
        # Proyecto sí vuelve a Secretaría para que habilite la nueva revisión.
        if stage.code in ("BORRADOR", "SUSTENTACION") and not thesis.juries:
            raise StageFlowError(
                "El expediente no tiene el jurado asignado en la Etapa 1.",
                409,
            )
        if (
            (stage.code == "PROYECTO" and not thesis.juries)
            or (is_subsanacion and stage.code != "BORRADOR")
        ):
            stage.status = "pendiente_secretaria"
            thesis.current_stage = stage.code
            thesis.stage_status = "PENDIENTE_SECRETARIA"
            StageFlowService._event(
                thesis.id, stage.id, user.id, role,
                    "envio_subsanacion_secretaria" if is_subsanacion else "envio_secretaria",
                (
                    f"Tesista envió la subsanación de '{stage.name}' para "
                    "habilitación de Secretaría"
                    if is_subsanacion else
                    f"Tesista envió '{stage.name}' para autorización de Secretaría"
                ),
            )
            StageFlowService._notify(
                StageFlowService._secretaria_user_ids(),
                f"{'Subsanación' if is_subsanacion else 'Envío'} pendiente de "
                f"habilitación: {stage.name} "
                f"({thesis.title[:60]})",
            )
            AuditService.log(
                f"Etapa '{stage.name}' enviada a Secretaría (tesis {thesis.id})",
                entity_type="THESIS_STAGE", entity_id=stage.id,
            )
            db.session.commit()
            return stage

        if stage.code == "BORRADOR":
            from backend.services.evaluation_service import EvaluationService
            voting_juries = EvaluationService.voting_juries(thesis.id)
            if len(voting_juries) != 3:
                raise StageFlowError(
                    "No se puede enviar el Borrador: deben estar activos los tres "
                    "jurados titulares o sus reemplazos habilitados por Secretaría.",
                    409,
                )

        stage.status = "en_revision"
        from backend.services.evaluation_service import EvaluationService
        EvaluationService._create_stage_evaluations(thesis, stage.code)
        if is_subsanacion:
            from backend.services.business_days_service import BusinessDaysService
            due_date = BusinessDaysService.calculate_due_date(date.today())
            due_datetime = datetime.combine(due_date, datetime.max.time())
            for evaluation in EvaluationService.voting_evaluations(thesis.id, stage.code):
                evaluation.status = "PENDIENTE"
                evaluation.start_date = datetime.utcnow()
                evaluation.due_date = due_datetime
                evaluation.completed_date = None
                evaluation.comments = None
        thesis.current_stage = stage.code
        thesis.stage_status = "EN_REVISION"
        if ThesisStateMachine.can_transition(thesis, "EN_REVISION"):
            ThesisStateMachine.transition(thesis, "EN_REVISION")
        StageFlowService._event(thesis.id, stage.id, user.id, role, "envio_revision",
                                f"Tesista envió '{stage.name}' a revisión")
        advisor_uid = thesis.advisor.user_id if getattr(thesis, "advisor", None) else None
        StageFlowService._notify([advisor_uid], f"Nuevo envío a revisión: {stage.name} ({thesis.title[:60]})")
        # El jurado recibe el aviso al crearse o reiniciarse sus evaluaciones.
        if stage.code != "BORRADOR":
            # Secretaría recibe los envíos que requieren su gestión; el
            # Borrador se deriva directamente a los jurados activos.
            from backend.models.role import Role
            from backend.models.user import User
            secretaria_role = Role.query.filter_by(name="SECRETARIA").first()
            secretaria_ids = (
                [staff.id for staff in User.query.filter_by(
                    role_id=secretaria_role.id, is_active=True
                ).all()]
                if secretaria_role else []
            )
            StageFlowService._notify(
                secretaria_ids,
                f"Nuevo envío del tesista: '{thesis.title[:80]}' · {stage.name}. "
                "El expediente está listo para seguimiento.",
            )
        AuditService.log(f"Etapa '{stage.name}' enviada a revisión (tesis {thesis.id})",
                         entity_type="THESIS_STAGE", entity_id=stage.id)
        db.session.commit()
        return stage

    @staticmethod
    def withdraw_submission(thesis, stage, user, role):
        raise StageFlowError(
            "La solicitud ya fue enviada y no puede retirarse. Solo se habilitará "
            "otra entrega al avanzar de etapa o por subsanación derivada por Secretaría.",
            409,
        )
        if stage.status != "en_revision":
            raise StageFlowError("Solo puede retirar una etapa que está en revisión", 409)

        latest_observation = StageObservation.query.filter_by(
            thesis_stage_id=stage.id
        ).order_by(StageObservation.created_at.desc(), StageObservation.id.desc()).first()
        if latest_observation and (
            not stage.submitted_at
            or latest_observation.created_at >= stage.submitted_at
        ):
            raise StageFlowError(
                "El jurado ya registró observaciones. Revise el dictamen antes de editar la solicitud.",
                409,
            )

        stage.status = "en_proceso"
        stage.submitted_at = None
        stage.subsanacion_due_date = None
        StageFlowService._event(
            thesis.id, stage.id, user.id, role, "envio_retirado",
            f"Tesista retiró '{stage.name}' de revisión para editar la solicitud",
        )
        reviewer_ids = [
            jury.teacher.user_id
            for jury in thesis.juries
            if getattr(jury, "teacher", None) and jury.teacher.user_id
        ]
        if getattr(thesis, "advisor", None) and thesis.advisor.user_id:
            reviewer_ids.append(thesis.advisor.user_id)
        StageFlowService._notify(
            reviewer_ids,
            f"El tesista retiró '{stage.name}' de revisión para editar la solicitud.",
        )
        AuditService.log(
            f"Etapa '{stage.name}' retirada de revisión (tesis {thesis.id})",
            entity_type="THESIS_STAGE",
            entity_id=stage.id,
        )
        db.session.commit()
        return stage

    @staticmethod
    def review(thesis, stage, user, role, decision, observation_text, category="general"):
        raise StageFlowError(
            "Registre el dictamen desde Evaluaciones. La etapa se resolverá "
            "automáticamente cuando concluyan los tres jurados habilitados.",
            409,
        )
        if stage.status != "en_revision":
            raise StageFlowError("La etapa no está en revisión (envío del tesista pendiente)", 409)
        decision = (decision or "").strip().lower()
        if observation_text:
            db.session.add(StageObservation(thesis_stage_id=stage.id, author_user_id=user.id,
                                            author_role=role, category=category,
                                            content=observation_text))
        if decision in ("aprobado", "aprobar", "approved"):
            stage.status = "completado"
            stage.completed_at = datetime.utcnow()
            StageFlowService._event(thesis.id, stage.id, user.id, role, "etapa_aprobada_docente",
                                    f"Jurado aprobó '{stage.name}'")
        elif decision in ("observado", "observar", "rechazado"):
            from backend.services.business_days_service import BusinessDaysService
            from backend.utils.constants import WORKING_DAYS_DEADLINE
            stage.status = "observado"
            # El tesista tiene 15 días hábiles (sin sábados, domingos ni
            # feriados) desde esta observación para presentar la subsanación.
            vencimiento = BusinessDaysService.calculate_due_date(
                date.today(), WORKING_DAYS_DEADLINE)
            stage.subsanacion_due_date = datetime.combine(vencimiento, datetime.max.time())
            StageFlowService._event(thesis.id, stage.id, user.id, role, "etapa_observada",
                                    f"Jurado observó/rechazó '{stage.name}'")
        else:
            raise StageFlowError("decision debe ser 'aprobado' u 'observado'", 400)
        StageFlowService._notify([StageFlowService._student_user_id(thesis)],
                                 f"Su etapa '{stage.name}' fue {decision}. Revise las observaciones.")
        AuditService.log(f"Revisión del jurado de '{stage.name}': {decision} (tesis {thesis.id})",
                         entity_type="THESIS_STAGE", entity_id=stage.id)
        db.session.commit()
        return stage

    @staticmethod
    def secretaria_validate(thesis, stage, user, role):
        if stage.status == "pendiente_secretaria":
            if stage.code == "BORRADOR":
                raise StageFlowError(
                    "El Borrador se envía directamente a los jurados activos; "
                    "Secretaría solo habilita accesitarios cuando corresponde.",
                    409,
                )
            from backend.services.business_days_service import BusinessDaysService
            from backend.services.evaluation_service import EvaluationService
            from backend.utils.constants import WORKING_DAYS_DEADLINE

            voting_juries = EvaluationService.voting_juries(thesis.id)
            if len(voting_juries) < 3:
                raise StageFlowError(
                    "El jurado asignado en la Etapa 1 no está completo. "
                    "Se requieren Presidente, Secretario y Vocal.",
                    409,
                )

            # Se reutiliza la terna de Proyecto; no se permite ni se requiere
            # una nueva asignación para Borrador o Sustentación.
            EvaluationService._create_stage_evaluations(thesis, stage.code)
            vencimiento = BusinessDaysService.calculate_due_date(
                date.today(), WORKING_DAYS_DEADLINE)
            due_datetime = datetime.combine(vencimiento, datetime.max.time())
            for evaluation in EvaluationService.voting_evaluations(
                    thesis.id, stage.code):
                evaluation.status = "PENDIENTE"
                evaluation.start_date = datetime.utcnow()
                evaluation.due_date = due_datetime
                evaluation.completed_date = None
                evaluation.comments = None

            stage.status = "en_revision"
            stage.validated_by_user_id = user.id
            stage.validated_at = datetime.utcnow()
            thesis.current_stage = stage.code
            thesis.stage_status = "EN_REVISION"
            if ThesisStateMachine.can_transition(thesis, "EN_REVISION"):
                ThesisStateMachine.transition(thesis, "EN_REVISION")

            StageFlowService._event(
                thesis.id, stage.id, user.id, role,
                "envio_autorizado_secretaria",
                f"Secretaría autorizó '{stage.name}' y la envió al jurado "
                "asignado en Proyecto",
            )
            reviewer_ids = [
                jury.teacher.user_id
                for jury in voting_juries
                if getattr(jury, "teacher", None) and jury.teacher.user_id
            ]
            StageFlowService._notify(
                reviewer_ids,
                f"Secretaría autorizó la revisión de {stage.name}: "
                f"{thesis.title[:60]}",
            )
            StageFlowService._notify(
                [StageFlowService._student_user_id(thesis)],
                f"Secretaría autorizó '{stage.name}'. El jurado ya puede revisarla.",
            )
            AuditService.log(
                f"Secretaría autorizó '{stage.name}' (tesis {thesis.id})",
                entity_type="THESIS_STAGE", entity_id=stage.id,
            )
            db.session.commit()
            return stage

        if stage.status == "observado_secretaria":
            from backend.services.business_days_service import BusinessDaysService
            from backend.utils.constants import WORKING_DAYS_DEADLINE
            vencimiento = BusinessDaysService.calculate_due_date(
                date.today(), WORKING_DAYS_DEADLINE)
            stage.status = "observado"
            stage.subsanacion_due_date = datetime.combine(
                vencimiento, datetime.max.time())
            StageFlowService._event(
                thesis.id, stage.id, user.id, role, "subsanacion_derivada",
                f"Secretaría derivó la subsanación de '{stage.name}' al tesista")
            StageFlowService._notify(
                [StageFlowService._student_user_id(thesis)],
                f"Secretaría habilitó la subsanación de '{stage.name}'. "
                "Revise los dictámenes y presente los documentos corregidos.")
            AuditService.log(
                f"Subsanación derivada al tesista (tesis {thesis.id}, etapa {stage.code})",
                entity_type="THESIS_STAGE", entity_id=stage.id)
            db.session.commit()
            return stage

        if stage.status not in ("en_revision", "completado"):
            raise StageFlowError("Solo puede validarse una etapa enviada a revisión", 409)

        # Regla normativa: no se abre la siguiente etapa sin documentos
        # obligatorios y sin la conformidad de los 3 jurados principales.
        if stage.order_index < 3:
            from backend.services.stage_transition_service import (
                StageTransitionService, StageTransitionError,
            )
            try:
                StageTransitionService.validate_advance(
                    thesis, stage.order_index, stage.order_index + 1)
            except StageTransitionError as exc:
                raise StageFlowError(exc.message, exc.status)

        if stage.status == "en_revision":
            stage.status = "completado"
            stage.completed_at = datetime.utcnow()
        stage.validated_by_user_id, stage.validated_at = user.id, datetime.utcnow()
        nxt = ThesisStage.query.filter(ThesisStage.thesis_id == thesis.id,
                                       ThesisStage.order_index == stage.order_index + 1).first()
        if nxt and nxt.status == "pendiente":
            nxt.status = "en_proceso"
        if not nxt:
            try:
                if ThesisStateMachine.can_transition(thesis, "SUSTENTADO"):
                    ThesisStateMachine.transition(thesis, "SUSTENTADO")
            except ThesisStateError:
                pass
        StageFlowService._sync_thesis(thesis, stage)
        StageFlowService._event(thesis.id, stage.id, user.id, role, "visto_bueno_secretaria",
                                f"Secretaría dio visto bueno a '{stage.name}'"
                                + (f"; avanzó a '{nxt.name}'" if nxt else "; flujo completado"))
        StageFlowService._notify([StageFlowService._student_user_id(thesis)],
                                 f"Visto bueno de Secretaría: '{stage.name}' completada"
                                 + (f". Ahora: {nxt.name}" if nxt else ". ¡Flujo completado!"))
        AuditService.log(f"Visto bueno Secretaría '{stage.name}' (tesis {thesis.id})",
                         entity_type="THESIS_STAGE", entity_id=stage.id)
        db.session.commit()
        return stage

    @staticmethod
    def add_observation(thesis, stage, user, role, content, category="general"):
        if not content:
            raise StageFlowError("El contenido de la observación es obligatorio", 400)
        obs = StageObservation(thesis_stage_id=stage.id, author_user_id=user.id,
                               author_role=role, category=category or "general", content=content)
        db.session.add(obs)
        StageFlowService._event(thesis.id, stage.id, user.id, role, "observacion",
                                f"Observación ({category}): {content[:120]}")
        db.session.commit()
        return obs
