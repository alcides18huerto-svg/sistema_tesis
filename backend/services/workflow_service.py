"""Motor del flujo de pasos del expediente (Proyecto → Borrador → Sustentación → Cierre).

Reglas:
- Los pasos se completan en orden; solo el paso 'en_proceso' puede completarse.
- Cada paso tiene un rol responsable y requisitos verificables (documentos,
  terna completa, número de resolución, programación, acta, repositorio...).
- En el paso de decisión el jurado aprueba u observa. Si observa, el tesista
  presenta el levantamiento y el jurado vuelve a evaluar (nueva revisión).
- No se puede iniciar una etapa sin haber completado la anterior.
- Cada paso completado queda en la bitácora (stage_events) y en la auditoría.
- Los números de resolución los indica el usuario; el sistema no los inventa.
"""
from collections import Counter
from datetime import datetime

from backend.extensions import db
from backend.models.document import Document
from backend.models.stage_step import StageStep
from backend.models.thesis_stage import ThesisStage, StageObservation
from backend.services.audit_service import AuditService
from backend.services.stage_flow_service import StageFlowService, StageFlowError
from backend.services.thesis_state_machine import ThesisStateMachine, ThesisStateError
from backend.services import workflow_definition as wf
from backend.utils.access_control import is_active_jury
from backend.utils.constants import (
    JURY_ACCESITARIO_SLOTS,
    JURY_ROLE_ACCESITARIO,
    THESIS_ACCESITARIOS_COUNT,
    THESIS_MIN_JURIES,
    TITULAR_JURY_ROLES,
    canonical_role_name,
)

# Número de etapa legado (theses.stage) que corresponde a cada etapa.
LEGACY_STAGE_NUMBER = {
    wf.STAGE_PROYECTO: 1,
    wf.STAGE_BORRADOR: 3,
    wf.STAGE_SUSTENTACION: 5,
    wf.STAGE_CIERRE: 6,
}

DECISION_APPROVE = ('aprobado', 'aprobar', 'conforme', 'conformidad')
DECISION_OBSERVE = ('observado', 'observar')
MAX_REFERENCE_LENGTH = 100
MAX_NOTE_LENGTH = 2000


class WorkflowService:
    # ── Inicialización ──────────────────────────────────────────────────────
    @staticmethod
    def ensure_steps(thesis):
        """Crea los pasos del expediente si aún no existen (idempotente)."""
        if StageStep.query.filter_by(thesis_id=thesis.id).first():
            return False

        legacy = {s.code: s for s in StageFlowService.ensure_stages(thesis)}
        active_assigned = False
        for stage_code in wf.STAGE_ORDER:
            legacy_stage = legacy.get(stage_code)
            stage_done = bool(legacy_stage and legacy_stage.status == 'completado')
            for index, step in enumerate(wf.steps_of(stage_code), start=1):
                if stage_done:
                    status = 'completado'
                elif not active_assigned and index == 1:
                    status = 'en_proceso'
                else:
                    status = 'pendiente'
                db.session.add(StageStep(
                    thesis_id=thesis.id, stage_code=stage_code, step_code=step.code,
                    order_index=index, status=status,
                    note='Migrado del flujo de etapas anterior' if stage_done else None,
                    completed_at=datetime.utcnow() if stage_done else None,
                ))
            if not stage_done:
                active_assigned = True
        db.session.flush()
        return True

    @staticmethod
    def _rows(thesis_id, stage_code=None):
        query = StageStep.query.filter_by(thesis_id=thesis_id)
        if stage_code:
            query = query.filter_by(stage_code=stage_code)
        return query.order_by(StageStep.order_index).all()

    # ── Consulta ────────────────────────────────────────────────────────────
    @staticmethod
    def get_workflow(thesis):
        created = WorkflowService.ensure_steps(thesis)
        if created:
            db.session.commit()
        rows = WorkflowService._rows(thesis.id)
        stages, current_stage, current_step, done_steps = [], None, None, 0
        for stage_code in wf.STAGE_ORDER:
            stage_rows = [r for r in rows if r.stage_code == stage_code]
            stage_done = bool(stage_rows) and all(r.status == 'completado' for r in stage_rows)
            done_steps += sum(1 for r in stage_rows if r.status == 'completado')
            active = next((r for r in stage_rows if r.status in ('en_proceso', 'observado')), None)
            if current_stage is None and not stage_done:
                current_stage, current_step = stage_code, active
            stages.append({
                'code': stage_code,
                'name': wf.STAGE_NAMES[stage_code],
                'completed': stage_done,
                'steps': [r.to_dict() for r in stage_rows],
            })
        return {
            'thesis_id': thesis.id,
            'status': thesis.status,
            'current_stage': current_stage,
            'current_step': current_step.to_dict() if current_step else None,
            'progress_percent': round(done_steps / len(rows) * 100) if rows else 0,
            'finished': current_stage is None,
            'stages': stages,
        }

    # ── Requisitos ──────────────────────────────────────────────────────────
    @staticmethod
    def _committee_error(thesis):
        """Devuelve el motivo por el que la terna vigente no es válida.

        Las filas históricas de titulares rechazados/sustituidos se conservan,
        por lo que no basta contar ``thesis.juries``. Se revisa la composición
        operativa: tres cargos titulares activos y los dos accesitarios
        numerados que fueron designados originalmente.
        """
        active_roles = [
            (jury.substituted_role or jury.role or '').upper()
            for jury in thesis.juries
            if is_active_jury(jury)
            and (jury.substituted_role or jury.role or '').upper()
            in TITULAR_JURY_ROLES
        ]
        active_counts = Counter(active_roles)
        if (
            len(active_roles) != len(TITULAR_JURY_ROLES)
            or any(active_counts[role] != 1 for role in TITULAR_JURY_ROLES)
        ):
            missing = [
                role.title()
                for role in TITULAR_JURY_ROLES
                if active_counts[role] == 0
            ]
            repeated = [
                role.title()
                for role in TITULAR_JURY_ROLES
                if active_counts[role] > 1
            ]
            details = []
            if missing:
                details.append(f"faltan: {', '.join(missing)}")
            if repeated:
                details.append(f"duplicados: {', '.join(repeated)}")
            return (
                "La terna debe tener exactamente un titular operativo por cargo"
                + (f" ({'; '.join(details)})." if details else ".")
            )

        reserves = [
            jury
            for jury in thesis.juries
            if (jury.role or '').upper() == JURY_ROLE_ACCESITARIO
        ]
        reserve_counts = Counter(jury.reserve_slot for jury in reserves)
        if (
            len(reserves) != THESIS_ACCESITARIOS_COUNT
            or any(reserve_counts[slot] != 1 for slot in JURY_ACCESITARIO_SLOTS)
        ):
            return (
                "La terna debe registrar exactamente un Accesitario 1 y un "
                "Accesitario 2, incluso si uno ya fue activado como reemplazo."
            )
        return None

    @staticmethod
    def _check_requirements(thesis, stage_code, step, reference):
        for req in step.requires:
            if req == wf.REQ_DOCUMENTS:
                if not WorkflowService._has_documents(thesis, stage_code):
                    raise StageFlowError('Debe cargar al menos un documento de esta etapa antes de continuar.', 400)
            elif req == wf.REQ_JURY:
                committee_error = WorkflowService._committee_error(thesis)
                if committee_error:
                    raise StageFlowError(
                        f'{committee_error} La conformación requiere '
                        f'{THESIS_MIN_JURIES} integrantes iniciales.', 409)
            elif req == wf.REQ_REFERENCE:
                if not reference:
                    raise StageFlowError('Debe indicar el número de la resolución.', 400)
            elif req == wf.REQ_SIMILARITY:
                has_report = thesis.turnitin_percentage is not None or Document.query.filter_by(
                    thesis_id=thesis.id, type='INFORME_SIMILITUD').first() is not None
                if not has_report:
                    raise StageFlowError('Falta registrar la constancia o informe de similitud.', 409)
            elif req == wf.REQ_DEFENSE_SCHEDULED:
                if not thesis.defense_date:
                    raise StageFlowError('Primero programe la fecha, lugar y hora de la sustentación.', 409)
            elif req == wf.REQ_DEFENSE_RESULT:
                if not thesis.defense_result:
                    raise StageFlowError('Falta registrar el resultado de la defensa.', 409)
            elif req == wf.REQ_DEFENSE_ACT:
                if not thesis.defense_act_signed:
                    raise StageFlowError('Falta registrar el acta de sustentación.', 409)
            elif req == wf.REQ_REPOSITORY:
                if (thesis.repository_status or '').upper() != 'DEPOSITADO':
                    raise StageFlowError('La publicación en el Repositorio Institucional aún no está registrada.', 409)

    @staticmethod
    def _has_documents(thesis, stage_code):
        stage = ThesisStage.query.filter_by(thesis_id=thesis.id, code=stage_code).first()
        if stage and Document.query.filter_by(thesis_stage_id=stage.id).first():
            return True
        if stage_code == wf.STAGE_PROYECTO:
            # Expedientes que cargaron el proyecto sin vincularlo a una etapa.
            return Document.query.filter(
                Document.thesis_id == thesis.id,
                Document.type.in_(('PDF_TESIS', 'WORD_TESIS'))).first() is not None
        return False

    @staticmethod
    def _is_jury_member(thesis, user):
        return any(j.teacher and j.teacher.user_id == user.id and is_active_jury(j) for j in thesis.juries)

    # ── Completar un paso ───────────────────────────────────────────────────
    @staticmethod
    def complete_step(thesis, stage_code, step_code, user, role,
                      decision=None, note=None, reference=None):
        step = wf.get_step(stage_code, step_code)
        if not step:
            raise StageFlowError('Paso no encontrado en el flujo.', 404)

        if WorkflowService.ensure_steps(thesis):
            db.session.flush()
        rows = WorkflowService._rows(thesis.id, stage_code)
        row = next((r for r in rows if r.step_code == step_code), None)
        if row is None:
            raise StageFlowError('Paso no encontrado para este expediente.', 404)

        role = canonical_role_name(role)
        allowed_roles = {canonical_role_name(r) for r in step.roles}
        if role not in allowed_roles:
            raise StageFlowError(
                f"Este paso corresponde a: {', '.join(sorted(allowed_roles))}. Su rol es {role}.", 403)
        if step.is_decision and not WorkflowService._is_jury_member(thesis, user):
            raise StageFlowError('Solo un miembro del jurado designado puede decidir en este paso.', 403)

        if row.status == 'completado':
            raise StageFlowError('Este paso ya fue completado.', 409)
        if row.status != 'en_proceso':
            raise StageFlowError('Este paso aún no está habilitado: complete primero el paso anterior.', 409)

        note = (note or '').strip()[:MAX_NOTE_LENGTH] or None
        reference = (reference or '').strip()[:MAX_REFERENCE_LENGTH] or None

        outcome = 'completado'
        if step.is_decision:
            normalized = (decision or '').strip().lower()
            if normalized in DECISION_APPROVE:
                outcome = 'aprobado'
            elif normalized in DECISION_OBSERVE:
                outcome = 'observado'
                if not note:
                    raise StageFlowError('Debe detallar las observaciones del jurado.', 400)
            else:
                raise StageFlowError("La decisión debe ser 'aprobado' u 'observado'.", 400)

        WorkflowService._check_requirements(thesis, stage_code, step, reference)

        now = datetime.utcnow()
        row.completed_by_user_id = user.id
        row.completed_at = now
        row.note = note
        row.reference = reference or row.reference

        if outcome == 'observado':
            # El jurado observa: el tesista debe presentar el levantamiento.
            row.status = 'observado'
            row.decision = 'observado'
            row.cycles += 1
            first = next(r for r in rows if r.step_code == wf.FIRST_STEP)
            first.status = 'en_proceso'
            first.completed_at = None
        else:
            row.status = 'completado'
            row.decision = 'aprobado' if step.is_decision else row.decision
            WorkflowService._advance(thesis, rows, row, stage_code)

        db.session.flush()
        WorkflowService._sync_stage_statuses(thesis)
        WorkflowService._sync_thesis(thesis, stage_code, step_code, outcome)

        legacy_stage = ThesisStage.query.filter_by(thesis_id=thesis.id, code=stage_code).first()
        if outcome == 'observado' and legacy_stage is not None:
            # Visible para el tesista en el panel de observaciones existente.
            db.session.add(StageObservation(
                thesis_stage_id=legacy_stage.id, author_user_id=user.id,
                author_role=role, category='general', content=note))
        verb ={'completado': 'completó', 'aprobado': 'aprobó', 'observado': 'observó'}[outcome]
        StageFlowService._event(
            thesis.id, legacy_stage.id if legacy_stage else None, user.id, role,
            'paso_' + outcome, f"{wf.STAGE_NAMES[stage_code]} — {verb} el paso '{step.name}'"
            + (f" (ref. {row.reference})" if row.reference else ''))
        advisor_uid = thesis.advisor.user_id if getattr(thesis, 'advisor', None) else None
        if role == canonical_role_name(wf.ROLE_TESISTA):
            StageFlowService._notify([advisor_uid], f"Nuevo paso del tesista: {step.name} ({thesis.title[:60]})")
        else:
            StageFlowService._notify([StageFlowService._student_user_id(thesis)],
                                     f"{wf.STAGE_NAMES[stage_code]}: {step.name} {outcome}.")
        db.session.commit()
        AuditService.log(f"Paso '{step.name}' ({stage_code}) {outcome} — tesis {thesis.id}",
                         user_id=user.id, entity_type='STAGE_STEP', entity_id=row.id)
        return row

    @staticmethod
    def _advance(thesis, rows, row, stage_code):
        """Habilita el paso siguiente (o la etapa siguiente al terminar esta)."""
        # Levantamiento presentado tras una observación: vuelve a evaluar el jurado.
        decision_row = next((r for r in rows if r.step_code == wf.DECISION_STEP), None)
        if (row.step_code == wf.FIRST_STEP and decision_row is not None
                and decision_row.status == 'observado'):
            decision_row.status = 'en_proceso'
            return

        later = [r for r in rows if r.order_index > row.order_index]
        if later:
            if later[0].status == 'pendiente':
                later[0].status = 'en_proceso'
            return

        # Última tarea de la etapa: abre la siguiente.
        position = wf.STAGE_ORDER.index(stage_code)
        if position + 1 < len(wf.STAGE_ORDER):
            next_rows = WorkflowService._rows(thesis.id, wf.STAGE_ORDER[position + 1])
            if next_rows and next_rows[0].status == 'pendiente':
                next_rows[0].status = 'en_proceso'

    # ── Sincronización con el modelo anterior ───────────────────────────────
    @staticmethod
    def _derive_stage_status(rows):
        if rows and all(r.status == 'completado' for r in rows):
            return 'completado'
        if any(r.status == 'observado' for r in rows):
            return 'observado'
        if rows and rows[0].status == 'completado':
            return 'en_revision'
        if any(r.status == 'en_proceso' for r in rows):
            return 'en_proceso'
        return 'pendiente'

    @staticmethod
    def _sync_stage_statuses(thesis):
        """Mantiene thesis_stages (barra de progreso existente) alineada con los pasos."""
        legacy = {s.code: s for s in StageFlowService.ensure_stages(thesis)}
        current_code = None
        for stage_code in wf.STAGE_ORDER:
            rows = WorkflowService._rows(thesis.id, stage_code)
            status = WorkflowService._derive_stage_status(rows)
            if current_code is None and status != 'completado':
                current_code = stage_code
            stage = legacy.get(stage_code)
            if stage is not None and stage.status != status:
                stage.status = status
                if status == 'completado':
                    stage.completed_at = datetime.utcnow()
                    stage.validated_at = stage.completed_at
        thesis.stage = LEGACY_STAGE_NUMBER[current_code or wf.STAGE_CIERRE]

    @staticmethod
    def _sync_thesis(thesis, stage_code, step_code, outcome):
        """Estado global del expediente, siempre mediante la máquina de estados."""
        target = None
        if stage_code == wf.STAGE_PROYECTO and step_code == wf.FIRST_STEP:
            target = 'EN_REVISION'
        elif step_code == wf.DECISION_STEP and outcome == 'observado':
            target = 'OBSERVADO'
        elif step_code == wf.FIRST_STEP and thesis.status == 'OBSERVADO':
            target = 'EN_REVISION'
        elif stage_code == wf.STAGE_BORRADOR and step_code == wf.DECISION_STEP and outcome == 'aprobado':
            target = 'APROBADO'  # conformidad del jurado: apto para sustentar
        if not target:
            return
        try:
            if ThesisStateMachine.can_transition(thesis, target):
                ThesisStateMachine.transition(thesis, target)
        except ThesisStateError:
            pass
