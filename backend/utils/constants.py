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

# Roles de Jurado en Posgrado: 3 titulares + 2 accesitarios de reserva.
JURY_ROLE_PRESIDENTE = 'PRESIDENTE'
JURY_ROLE_SECRETARIO = 'SECRETARIO'
JURY_ROLE_VOCAL = 'VOCAL'
JURY_ROLE_ACCESITARIO = 'ACCESITARIO'
# Alias de entrada/UI. En base de datos se conserva el rol ACCESITARIO y se
# diferencia cada suplente mediante ``juries.reserve_slot``.
JURY_ROLE_ACCESITARIO_1 = 'ACCESITARIO_1'
JURY_ROLE_ACCESITARIO_2 = 'ACCESITARIO_2'
JURY_ACCESITARIO_SLOTS = (1, 2)
# Nombres de roles de jurado heredados. No se asignan en nuevas ternas y se
# tratan como reservas sin permiso hasta que se migren/activen formalmente.
JURY_ROLE_AUXILIAR = 'AUXILIAR'
JURY_ROLE_AUDITOR = 'AUDITOR'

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
    JURY_ROLE_ACCESITARIO,
    JURY_ROLE_ACCESITARIO_1,
    JURY_ROLE_ACCESITARIO_2,
)
LEGACY_RESERVE_JURY_ROLES = (
    JURY_ROLE_AUXILIAR,
    JURY_ROLE_AUDITOR,
)
RESERVE_JURY_ROLE_ALIASES = (
    JURY_ROLE_ACCESITARIO,
    JURY_ROLE_ACCESITARIO_1,
    JURY_ROLE_ACCESITARIO_2,
    *LEGACY_RESERVE_JURY_ROLES,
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
    TEACHER_CATEGORY_PRINCIPAL: 'Docente principal',
    TEACHER_CATEGORY_AUXILIAR: 'Docente auxiliar',
    TEACHER_CATEGORY_AUDITOR: 'Docente auditor',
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
# Solo estos estados representan una designación vigente. Cualquier estado
# desconocido se trata de forma segura como no autorizado.
ACTIVE_JURY_STATUSES = ('ASIGNADO', 'ACEPTADO')

# Roles legados mantenidos exclusivamente para compatibilidad transicional
JURY_ROLE_ASESOR = 'ASESOR'
# Compatibilidad para registros que aún guardan la antigua relación entre
# categoría docente y cargo. Las nuevas ternas no usan estos cargos.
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
# Conformación: 3 titulares + 2 accesitarios en reserva = 5 integrantes.
THESIS_PRINCIPALS_COUNT = 3
THESIS_RANDOM_COMPLEMENTS = 2  # Compatibilidad con propuestas de docentes.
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
# Roles almacenados que equivalen al perfil institucional JURADO. Se usan al
# consultar directorios de docentes mientras existan bases heredadas.
INSTITUTIONAL_JURY_ROLE_NAMES = (ROLE_JURADO, 'DOCENTE', 'TEACHER')


def is_accesitario_role(role_name) -> bool:
    """Indica si un rol representa una reserva, incluso en datos legados."""
    return str(role_name or '').strip().upper() in RESERVE_JURY_ROLE_ALIASES


def canonical_role_name(role_name):
    if role_name is None:
        return None
    name = str(role_name).strip().upper()
    return ROLE_ALIASES.get(name, name)
