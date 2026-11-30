"""Definición del flujo de pasos del expediente de tesis (UNHEVAL).

Es la única fuente de verdad de la secuencia de cada etapa. Los pasos se
ejecutan en orden y cada uno tiene un rol responsable:

ETAPA 1 — PROYECTO
    Presentación → Secretaría → Jurado → Observaciones o aprobación → Resolución
ETAPA 2 — BORRADOR
    Presentación → Validación → Jurado → Observaciones o conformidad → Constancia de similitud
ETAPA 3 — SUSTENTACIÓN
    Solicitud → Programación → Resolución → Acto público → Calificación → Acta
CIERRE Y SEGUIMIENTO
    Documentación final → Publicación en el Repositorio Institucional

Los plazos y requisitos normativos concretos (cuántos días, qué documentos)
se configuran aparte; aquí solo vive el orden y la responsabilidad.
"""
from dataclasses import dataclass
from typing import Optional, Tuple

ROLE_ESTUDIANTE = 'ESTUDIANTE'
ROLE_DOCENTE = 'DOCENTE'
STAFF = ('SECRETARIA', 'ADMINISTRADOR')

# Códigos de etapa. PROYECTO/BORRADOR/SUSTENTACION coinciden con thesis_stages;
# CIERRE es la fase final y no tiene fila en thesis_stages.
STAGE_PROYECTO = 'PROYECTO'
STAGE_BORRADOR = 'BORRADOR'
STAGE_SUSTENTACION = 'SUSTENTACION'
STAGE_CIERRE = 'CIERRE'

STAGE_ORDER = (STAGE_PROYECTO, STAGE_BORRADOR, STAGE_SUSTENTACION, STAGE_CIERRE)

STAGE_NAMES = {
    STAGE_PROYECTO: 'Etapa 1 — Proyecto de tesis',
    STAGE_BORRADOR: 'Etapa 2 — Borrador de tesis',
    STAGE_SUSTENTACION: 'Etapa 3 — Sustentación',
    STAGE_CIERRE: 'Cierre y seguimiento',
}

# Requisitos que el sistema comprueba antes de permitir completar un paso.
REQ_DOCUMENTS = 'documents'            # al menos un documento cargado en la etapa
REQ_JURY = 'jury'                      # terna completa designada
REQ_REFERENCE = 'reference'            # número de resolución indicado por el usuario
REQ_SIMILARITY = 'similarity'          # constancia o reporte de similitud registrado
REQ_DEFENSE_SCHEDULED = 'defense_scheduled'
REQ_DEFENSE_RESULT = 'defense_result'
REQ_DEFENSE_ACT = 'defense_act'
REQ_REPOSITORY = 'repository'


@dataclass(frozen=True)
class StepDef:
    code: str
    name: str
    roles: Tuple[str, ...]
    requires: Tuple[str, ...] = ()
    # Paso en el que decide el jurado: admite aprobar u observar.
    is_decision: bool = False


WORKFLOW = {
    STAGE_PROYECTO: (
        StepDef('PRESENTACION', 'Presentación del proyecto', (ROLE_ESTUDIANTE,), (REQ_DOCUMENTS,)),
        StepDef('SECRETARIA', 'Verificación en Secretaría', STAFF),
        StepDef('JURADO', 'Designación y notificación del jurado', STAFF, (REQ_JURY,)),
        StepDef('DECISION', 'Observaciones o aprobación', (ROLE_DOCENTE,), is_decision=True),
        StepDef('RESOLUCION', 'Resolución de aprobación', STAFF, (REQ_REFERENCE,)),
    ),
    STAGE_BORRADOR: (
        StepDef('PRESENTACION', 'Presentación del borrador', (ROLE_ESTUDIANTE,), (REQ_DOCUMENTS,)),
        StepDef('VALIDACION', 'Validación documental', STAFF),
        StepDef('JURADO', 'Envío al jurado evaluador', STAFF, (REQ_JURY,)),
        StepDef('DECISION', 'Observaciones o conformidad', (ROLE_DOCENTE,), is_decision=True),
        StepDef('SIMILITUD', 'Constancia de similitud', STAFF, (REQ_SIMILARITY,)),
    ),
    STAGE_SUSTENTACION: (
        StepDef('SOLICITUD', 'Solicitud de sustentación', (ROLE_ESTUDIANTE,)),
        StepDef('PROGRAMACION', 'Programación de fecha, lugar y hora', STAFF, (REQ_DEFENSE_SCHEDULED,)),
        StepDef('RESOLUCION', 'Resolución de sustentación', STAFF, (REQ_REFERENCE,)),
        StepDef('ACTO_PUBLICO', 'Acto público de sustentación', STAFF),
        StepDef('CALIFICACION', 'Calificación', STAFF, (REQ_DEFENSE_RESULT,)),
        StepDef('ACTA', 'Acta de sustentación', STAFF, (REQ_DEFENSE_ACT,)),
    ),
    STAGE_CIERRE: (
        StepDef('DOCUMENTACION_FINAL', 'Documentación final', (ROLE_ESTUDIANTE,)),
        StepDef('REPOSITORIO', 'Publicación en el Repositorio Institucional', STAFF, (REQ_REPOSITORY,)),
    ),
}

# Tras una observación del jurado, el tesista vuelve a FIRST_STEP para presentar
# el levantamiento y, al completarlo, el jurado retoma DECISION (nueva revisión)
# sin repetir la verificación de Secretaría ni la designación del jurado.
DECISION_STEP = 'DECISION'
FIRST_STEP = 'PRESENTACION'


def steps_of(stage_code: str) -> Tuple[StepDef, ...]:
    return WORKFLOW[stage_code]


def get_step(stage_code: str, step_code: str) -> Optional[StepDef]:
    for step in WORKFLOW.get(stage_code, ()):
        if step.code == step_code:
            return step
    return None
