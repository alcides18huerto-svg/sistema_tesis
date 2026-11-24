"""
Constantes globales del Sistema de Tesis UNHEVAL
"""

# Roles
ROLE_ADMIN = 'ADMINISTRADOR'
ROLE_SECRETARIA = 'SECRETARIA'
ROLE_JURADO = 'JURADO'
ROLE_TESISTA = 'TESISTA'

ROLES_LIST = [ROLE_ADMIN, ROLE_SECRETARIA, ROLE_JURADO, ROLE_TESISTA]

# Estados de Tesis
THESIS_STATUS_REGISTRADO = 'REGISTRADO'
THESIS_STATUS_EN_REVISION = 'EN_REVISION'
THESIS_STATUS_OBSERVADO = 'OBSERVADO'
THESIS_STATUS_APROBADO = 'APROBADO'
THESIS_STATUS_RECHAZADO = 'RECHAZADO'
THESIS_STATUS_SUSTENTADO = 'SUSTENTADO'

# Roles de Jurado
JURY_ROLE_PRESIDENTE = 'PRESIDENTE'
JURY_ROLE_SECRETARIO = 'SECRETARIO'
JURY_ROLE_VOCAL = 'VOCAL'
# Complementos de la terna (categoria docente AUXILIAR / AUDITOR)
JURY_ROLE_ASESOR = 'ASESOR'
JURY_ROLE_AUDITOR = 'AUDITOR'

# ── Categorias docentes y conformacion de ternas ────────────────────────────
# PRINCIPAL: siempre revisa (integran la terna obligatoria de 3).
# AUXILIAR: 1 elegido al azar por terna.
# AUDITOR:  1 elegido al azar por terna.
TEACHER_CATEGORY_PRINCIPAL = 'PRINCIPAL'
TEACHER_CATEGORY_AUXILIAR = 'AUXILIAR'
TEACHER_CATEGORY_AUDITOR = 'AUDITOR'

TEACHER_CATEGORIES = (
    TEACHER_CATEGORY_PRINCIPAL,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_AUDITOR,
)

TEACHER_CATEGORY_LABELS = {
    TEACHER_CATEGORY_PRINCIPAL: 'Docente principal',
    TEACHER_CATEGORY_AUXILIAR: 'Docente auxiliar',
    TEACHER_CATEGORY_AUDITOR: 'Docente auditor',
}

# Los PRINCIPALES ocupan solo los 3 roles obligatorios de la terna.
PRINCIPAL_JURY_ROLES = (
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
)

# Rol de terna que corresponde a cada categoria elegible al azar.
CATEGORY_EXTRA_ROLE = {
    TEACHER_CATEGORY_AUXILIAR: JURY_ROLE_ASESOR,
    TEACHER_CATEGORY_AUDITOR: JURY_ROLE_AUDITOR,
}

# Estados de Evaluación
EVAL_STATUS_PENDIENTE = 'PENDIENTE'
EVAL_STATUS_APROBADO = 'APROBADO'
EVAL_STATUS_OBSERVADO = 'OBSERVADO'
EVAL_STATUS_RECHAZADO = 'RECHAZADO'

# ── Etapas de evaluación del jurado (flujo de 3 etapas) ─────────────────────
EVAL_STAGE_PROYECTO = 'PROYECTO'
EVAL_STAGE_BORRADOR = 'BORRADOR'
EVAL_STAGE_SUSTENTACION = 'SUSTENTACION'
EVAL_STAGES = (EVAL_STAGE_PROYECTO, EVAL_STAGE_BORRADOR, EVAL_STAGE_SUSTENTACION)

# Días hábiles de plazo por etapa de evaluación.
# Regla normativa UNHEVAL: TODOS los plazos de revisión/subsanación son de
# exactamente 15 días hábiles (excluye sábados, domingos y feriados).
STAGE_DEADLINE_DAYS = {
    EVAL_STAGE_PROYECTO: 15,
    EVAL_STAGE_BORRADOR: 15,
    EVAL_STAGE_SUSTENTACION: 15,
}

# Reglas de Negocio UNHEVAL
# Cantidad de docentes PRINCIPALES que revisan cada tesis (regla del usuario).
THESIS_PRINCIPALS_COUNT = 7
# Complementos elegidos al azar por terna (1 auxiliar + 1 auditor).
THESIS_RANDOM_COMPLEMENTS = 2
# Total minimo de la terna: 3 principales + 1 auxiliar + 1 auditor.
THESIS_MIN_JURIES = 5

WORKING_DAYS_DEADLINE = 15  # 15 días hábiles para revisión de jurados
WARNING_DAYS_URGENT = 2     # Semáforo rojo a falta de 2 días
WARNING_DAYS_ALERT = 5      # Semáforo amarillo a falta de 5 días


# Compatibilidad con nombres de rol heredados en BD/c?digo antiguo
ROLE_ALIASES = {
    'ESTUDIANTE': ROLE_TESISTA,
    'STUDENT': ROLE_TESISTA,
    'DOCENTE': ROLE_JURADO,
    'TEACHER': ROLE_JURADO,
    'ADMIN': ROLE_ADMIN,
}

def canonical_role_name(role_name):
    if role_name is None:
        return None
    name = str(role_name).strip().upper()
    return ROLE_ALIASES.get(name, name)
