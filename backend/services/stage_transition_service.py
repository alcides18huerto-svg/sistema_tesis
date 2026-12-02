"""Validador normativo de transiciones entre etapas (1 → 2 → 3).

Se usa desde los puntos que pueden avanzar un expediente:
  * PUT /api/theses/<id>/stage  (ruta legacy, se conserva)
  * StageFlowService.secretaria_validate (flujo dinámico de 3 etapas)

Reglas:
  1. No se puede saltar etapas: solo se admite `destino = origen + 1`.
  2. La etapa de origen debe tener todos sus documentos obligatorios.
   3. Los 3 jurados titulares (PRESIDENTE/SECRETARIO/VOCAL) deben haber
      emitido dictamen APROBADO para esa etapa. Un accesitario activado ocupa
      el cargo del titular sustituido.
"""
from backend.extensions import db
from backend.models.document import Document
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.thesis import Thesis
from backend.models.thesis_stage import STAGE_REQUIRED_DOCS
from backend.utils.access_control import is_active_jury
from backend.utils.constants import PRINCIPAL_JURY_ROLES

STAGE_CODES = {1: 'PROYECTO', 2: 'BORRADOR', 3: 'SUSTENTACION'}
REQUIRED_JURORS = 3


class StageTransitionError(Exception):
    def __init__(self, message, status=409):
        super().__init__(message)
        self.message = message
        self.status = status


class StageTransitionService:
    @staticmethod
    def principal_jury_ids(thesis_id):
        # Un accesitario activado conserva el rol ACCESITARIO, pero opera con
        # el cargo titular registrado en ``substituted_role``. Se toma un único
        # evaluador activo por cargo para impedir votos duplicados.
        by_role = {}
        for jury in Jury.query.filter_by(thesis_id=thesis_id).order_by(Jury.id.desc()).all():
            effective_role = (jury.substituted_role or jury.role or '').upper()
            if is_active_jury(jury) and effective_role in PRINCIPAL_JURY_ROLES:
                by_role.setdefault(effective_role, jury.id)
        return [by_role[role] for role in PRINCIPAL_JURY_ROLES if role in by_role]

    @classmethod
    def documentos_faltantes(cls, thesis_id, stage_code):
        required = [tipo for tipo, _label, optional
                    in STAGE_REQUIRED_DOCS.get(stage_code, []) if not optional]
        presentes = {(d.type or '').upper()
                     for d in Document.query.filter_by(thesis_id=thesis_id).all()}
        return [tipo for tipo in required if tipo.upper() not in presentes]

    @classmethod
    def conformidad_jurados(cls, thesis_id, stage_code):
        """Devuelve (ok, detalle) sobre la terna operativa de tres titulares."""
        # La ruta legacy de transición también debe respetar la conformación
        # vigente; no basta con encontrar tres evaluaciones aprobadas.
        from backend.services.workflow_service import WorkflowService
        thesis = db.session.get(Thesis, thesis_id)
        committee_error = WorkflowService._committee_error(thesis) if thesis else "Expediente no encontrado."
        if committee_error:
            return False, committee_error

        jury_ids = cls.principal_jury_ids(thesis_id)
        if len(jury_ids) != REQUIRED_JURORS:
            return False, (f"Se requieren {REQUIRED_JURORS} jurados titulares "
                            f"asignados; hay {len(jury_ids)}.")
        aprobados = 0
        if jury_ids:
            aprobados = Evaluation.query.filter(
                Evaluation.jury_id.in_(jury_ids),
                Evaluation.eval_stage == stage_code,
                Evaluation.status == 'APROBADO',
            ).count()
        if aprobados != REQUIRED_JURORS:
            return False, (f"Se requiere la conformidad de los {REQUIRED_JURORS} "
                            f"jurados titulares en '{stage_code}'; "
                            f"aprueban {aprobados}/{REQUIRED_JURORS}.")
        return True, None

    @classmethod
    def validate_advance(cls, thesis, from_stage, to_stage):
        """Valida el avance. Lanza StageTransitionError si no es procedente."""
        if thesis is None:
            raise StageTransitionError("Expediente no encontrado.", 404)

        try:
            from_stage, to_stage = int(from_stage), int(to_stage)
        except (TypeError, ValueError):
            raise StageTransitionError("Las etapas deben ser números enteros.", 400)

        src_code = STAGE_CODES.get(from_stage)
        dst_code = STAGE_CODES.get(to_stage)

        if to_stage != from_stage + 1 or not src_code or not dst_code:
            raise StageTransitionError(
                "No se puede saltar de etapa: solo se admite avanzar de la "
                "Etapa 1 (Proyecto) a la 2 (Borrador), o de la 2 a la 3 "
                "(Sustentación).", 409)

        faltan = cls.documentos_faltantes(thesis.id, src_code)
        if faltan:
            raise StageTransitionError(
                "Faltan documentos obligatorios de la etapa anterior: "
                + ', '.join(faltan), 409)

        ok, detalle = cls.conformidad_jurados(thesis.id, src_code)
        if not ok:
            raise StageTransitionError(detalle, 409)

        return True
