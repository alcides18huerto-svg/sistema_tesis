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

# Roles de Jurado en Posgrado (SGC UNHEVAL M2.1.5 y M2.2.5: 3 titulares + 1 auxiliar + 1 auditor)
JURY_ROLE_PRESIDENTE = 'PRESIDENTE'
JURY_ROLE_SECRETARIO = 'SECRETARIO'
JURY_ROLE_VOCAL = 'VOCAL'
JURY_ROLE_ACCESITARIO = 'ACCESITARIO'  # Figura legal heredada: sustitución por resolución
JURY_ROLE_AUXILIAR = 'AUXILIAR'

# Roles titulares obligatorios que evalúan y emiten dictamen
TITULAR_JURY_ROLES = (
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
)
# Compatibilidad retroactiva con código legado
PRINCIPAL_JURY_ROLES = TITULAR_JURY_ROLES

ALL_POSGRADO_JURY_ROLES = (
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
    JURY_ROLE_AUXILIAR,
    'AUDITOR',
    JURY_ROLE_ACCESITARIO,
)

# Categorias docentes (escalafón universitario)
TEACHER_CATEGORY_PRINCIPAL = 'PRINCIPAL'
TEACHER_CATEGORY_AUXILIAR = 'AUXILIAR'
TEACHER_CATEGORY_AUDITOR = 'AUDITOR'

TEACHER_CATEGORIES = (
    TEACHER_CATEGORY_PRINCIPAL,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_AUDITOR,
)

TEACHER_CATEGORY_LABELS = {
    TEACHER_CATEGORY_PRINCIPAL: 'Jurado principal',
    TEACHER_CATEGORY_AUXILIAR: 'Jurado auxiliar',
    TEACHER_CATEGORY_AUDITOR: 'Jurado auditor',
}

# Líneas Académicas Oficiales SGC - Unidad de Posgrado UNHEVAL
ACADEMIC_LINE_M2_1 = 'M2.1'  # Maestrías y Doctorados
ACADEMIC_LINE_M2_2 = 'M2.2'  # Segunda Especialidad Profesional
ACADEMIC_LINES = (ACADEMIC_LINE_M2_1, ACADEMIC_LINE_M2_2)

# Tipos de Programa de Posgrado
PROGRAM_TYPE_MAESTRIA = 'MAESTRIA'
PROGRAM_TYPE_DOCTORADO = 'DOCTORADO'
PROGRAM_TYPE_SEGUNDA_ESPECIALIDAD = 'SEGUNDA_ESPECIALIDAD'
PROGRAM_TYPES = (
    PROGRAM_TYPE_MAESTRIA,
    PROGRAM_TYPE_DOCTORADO,
    PROGRAM_TYPE_SEGUNDA_ESPECIALIDAD,
)

# Conteo normativo de jurados de Posgrado (3 principales/titulares + 2 accesitarios = 5)
THESIS_TITULAR_JURIES_COUNT = 3
THESIS_ACCESITARIOS_COUNT = 2  # En reserva hasta incumplimiento de un titular
THESIS_TOTAL_JURIES_COUNT = 5
THESIS_MIN_JURIES = 5

# Estados de jurado que NO habilitan evaluación ni acceso a archivos
INACTIVE_JURY_STATUSES = ('EN_RESERVA', 'INCUMPLIDO', 'SUSTITUIDO', 'RECHAZADO')

# Roles legados mantenidos exclusivamente para compatibilidad transicional
JURY_ROLE_ASESOR = 'ASESOR'
JURY_ROLE_AUDITOR = 'AUDITOR'
# Compatibilidad con categorías de docentes en propuestas
CATEGORY_EXTRA_ROLE = {
    TEACHER_CATEGORY_AUXILIAR: JURY_ROLE_AUXILIAR,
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

# Reglas de Negocio UNHEVAL - Unidad de Posgrado (SGC M2.1 y M2.2)
# Conformación de terna: 3 titulares + 1 auxiliar + 1 auditor = 5 especialistas.
# (Eliminada regla obsoleta de pregrado de 7 principales + 2 aleatorios)
THESIS_PRINCIPALS_COUNT = 3
THESIS_RANDOM_COMPLEMENTS = 2
THESIS_MIN_JURIES = 5

# PENDIENTE DE VALIDACIÓN INSTITUCIONAL (Fase 0):
# El valor 14/20 no aparece en ninguna ficha SGC versionada. Se conserva como
# referencia, pero su aplicación está DESACTIVADA hasta validación oficial.
DEFENSE_MIN_SCORE = 14.0
ENFORCE_DEFENSE_MIN_SCORE = False

WORKING_DAYS_DEADLINE = 15  # 15 días hábiles para revisión de jurados
WARNING_DAYS_URGENT = 2     # Semáforo rojo a falta de 2 días
WARNING_DAYS_ALERT = 5      # Semáforo amarillo a falta de 5 días


# Compatibilidad con nombres de rol heredados en BD/código antiguo.
ROLE_ALIASES = {
    'DOCENTE': ROLE_JURADO,
    'TEACHER': ROLE_JURADO,
    'ADMIN': ROLE_ADMIN,
}

def canonical_role_name(role_name):
    if role_name is None:
        return None
    name = str(role_name).strip().upper()
    return ROLE_ALIASES.get(name, name)
