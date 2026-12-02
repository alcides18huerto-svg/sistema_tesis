"""Configuración del modelo académico oficial — Unidad de Posgrado UNHEVAL (FASE 1).

Implementa la diferenciación entre las dos líneas académicas de Posgrado:
- Línea M2.1: Maestrías y Doctorados (Proceso SGC M2.1.5)
- Línea M2.2: Segunda Especialidad Profesional (Proceso SGC M2.2.5)

Cada línea comprende seis (6) subprocesos secuenciales con denominaciones,
documentos, entregables y resultados académicos propios.

Todo dato no confirmado en las fichas del SGC o por la Decanatura queda registrado
como [PENDIENTE DE VALIDACIÓN INSTITUCIONAL] y es parametrizable/configurable.
"""
from typing import Dict, List, Any, Optional

LINE_M21 = 'M2.1'  # Maestrías y Doctorados
LINE_M22 = 'M2.2'  # Segunda Especialidad Profesional
ACADEMIC_LINES = (LINE_M21, LINE_M22)

# Catálogo oficial de programas de Posgrado por línea
PROGRAM_CATALOG = {
    LINE_M21: {
        'name': 'Maestrías y Doctorados',
        'code_prefix': 'M2.1.5',
        'award_type': 'GRADO_ACADEMICO',
        'award_label': 'Grado Académico de Maestro o Doctor',
        'deliverables': {
            'proyecto': 'Proyecto de Tesis',
            'borrador': 'Borrador de Tesis',
            'sustentacion': 'Tesis',
            'otorgamiento': 'Grado Académico de Maestro o Doctor',
        },
        'programs': [
            {'name': 'Maestría en Psicología', 'level': 'MAESTRIA', 'award': 'Grado Académico de Maestro en Psicología'},
            {'name': 'Maestría en Educación', 'level': 'MAESTRIA', 'award': 'Grado Académico de Maestro en Educación'},
            {'name': 'Maestría en Gestión Pública', 'level': 'MAESTRIA', 'award': 'Grado Académico de Maestro en Gestión Pública'},
            {'name': 'Doctorado en Psicología', 'level': 'DOCTORADO', 'award': 'Grado Académico de Doctor en Psicología'},
            {'name': 'Doctorado en Educación', 'level': 'DOCTORADO', 'award': 'Grado Académico de Doctor en Educación'},
            {'name': 'Doctorado en Ciencias de la Salud', 'level': 'DOCTORADO', 'award': 'Grado Académico de Doctor en Ciencias de la Salud'},
        ],
    },
    LINE_M22: {
        'name': 'Segunda Especialidad Profesional',
        'code_prefix': 'M2.2.5',
        'award_type': 'TITULO_PROFESIONAL',
        'award_label': 'Título de Segunda Especialidad Profesional',
        'deliverables': {
            'proyecto': 'Trabajo Académico o Proyecto de Tesis',
            'borrador': 'Informe Final del Trabajo Académico',
            'sustentacion': 'Trabajo Académico',
            'otorgamiento': 'Título de Segunda Especialidad Profesional',
        },
        'programs': [
            {'name': 'Segunda Especialidad Profesional en Psicología Clínica y de la Salud', 'level': 'SEGUNDA_ESPECIALIDAD', 'award': 'Título de Especialista en Psicología Clínica y de la Salud'},
            {'name': 'Segunda Especialidad Profesional en Psicología Educativa', 'level': 'SEGUNDA_ESPECIALIDAD', 'award': 'Título de Especialista en Psicología Educativa'},
            {'name': 'Segunda Especialidad Profesional en Neuropsicología', 'level': 'SEGUNDA_ESPECIALIDAD', 'award': 'Título de Especialista en Neuropsicología'},
        ],
    },
}

# Los seis subprocesos secuenciales oficiales SGC por línea
SUBPROCESOS_SGC = {
    LINE_M21: [
        {
            'order': 1,
            'code': 'M2.1.5.1',
            'label': 'FP Asesoría para proyecto de tesis',
            'stage_short': 'ASESORIA_PROYECTO',
            'stage_tab': 'PROYECTO',
            'actors': ['Tesista', 'Asesor', 'Coordinación'],
            'deliverables': ['Carta de aceptación', 'Reporte Turnitin', 'Informe de conformidad del asesor'],
            'exit_condition': 'Documentos obligatorios y conformidad del asesor registrados',
        },
        {
            'order': 2,
            'code': 'M2.1.5.2',
            'label': 'FP Evaluación del proyecto de tesis',
            'stage_short': 'EVALUACION_PROYECTO',
            'stage_tab': 'PROYECTO',
            'actors': ['3 Jurados Titulares', 'Accesitario 1 y 2 (en reserva)', 'Tesista', 'Secretaría'],
            'deliverables': ['3 Dictámenes individuales', 'Matriz de observaciones', 'Resolución de aprobación'],
            'approval_rule': '3/3 conformidades de los jurados titulares',
            'exit_condition': '3/3 CONFORME y Resolución de aprobación de proyecto emitida',
        },
        {
            'order': 3,
            'code': 'M2.1.5.3',
            'label': 'FP Asesoría para el borrador de tesis',
            'stage_short': 'ASESORIA_BORRADOR',
            'stage_tab': 'BORRADOR',
            'actors': ['Tesista', 'Asesor'],
            'deliverables': ['Borrador de tesis', 'Segundo reporte Turnitin', 'Informe de conformidad del asesor'],
            'exit_condition': 'Requisitos y conformidad del asesor registrados',
        },
        {
            'order': 4,
            'code': 'M2.1.5.4',
            'label': 'FP Evaluación del borrador de tesis',
            'stage_short': 'EVALUACION_BORRADOR',
            'stage_tab': 'BORRADOR',
            'actors': ['3 Jurados Titulares', 'Accesitario 1 y 2 (en reserva)', 'Tesista', 'Secretaría'],
            'deliverables': ['Dictámenes de revisión final', 'Matriz de levantamiento', 'Estado Apto para Sustentación'],
            'approval_rule': '3/3 conformidades de los jurados titulares',
            'exit_condition': '3/3 conformidades y declaración formal de APTO PARA SUSTENTACIÓN',
        },
        {
            'order': 5,
            'code': 'M2.1.5.5',
            'label': 'FP Evaluación de la sustentación de tesis',
            'stage_short': 'SUSTENTACION',
            'stage_tab': 'SUSTENTACION',
            'actors': ['Presidente', 'Secretario', 'Vocal', 'Tesista'],
            'deliverables': ['Resolución de fecha y hora', 'Calificaciones individuales', 'Acta de Sustentación'],
            'exit_condition': 'Acta de Sustentación suscrita por el jurado',
        },
        {
            'order': 6,
            'code': 'M2.1.5.6',
            'label': 'FP Otorgamiento del grado académico',
            'stage_short': 'OTORGAMIENTO',
            'stage_tab': 'OTORGAMIENTO',
            'actors': ['Tesista', 'Unidad de Posgrado', 'Consejo Universitario'],
            'deliverables': ['Constancia de repositorio institucional', 'Expediente administrativo', 'Diploma de Grado de Maestro o Doctor'],
            'exit_condition': 'Emisión y registro del diploma de Grado Académico',
        },
    ],
    LINE_M22: [
        {
            'order': 1,
            'code': 'M2.2.5.1',
            'label': 'FP Asesoría para trabajo académico o proyecto de tesis',
            'stage_short': 'ASESORIA_PROYECTO',
            'stage_tab': 'PROYECTO',
            'actors': ['Tesista', 'Asesor', 'Coordinación'],
            'deliverables': ['Carta de aceptación', 'Reporte Turnitin', 'Informe de conformidad del asesor'],
            'exit_condition': 'Documentos obligatorios y conformidad del asesor registrados',
        },
        {
            'order': 2,
            'code': 'M2.2.5.2',
            'label': 'FP Evaluación del trabajo académico o proyecto de tesis',
            'stage_short': 'EVALUACION_PROYECTO',
            'stage_tab': 'PROYECTO',
            'actors': ['3 Jurados Titulares', 'Accesitario 1 y 2 (en reserva)', 'Tesista', 'Secretaría'],
            'deliverables': ['3 Dictámenes individuales', 'Matriz de observaciones', 'Resolución de aprobación'],
            'approval_rule': '3/3 conformidades de los jurados titulares',
            'exit_condition': '3/3 CONFORME y Resolución de aprobación de trabajo académico emitida',
        },
        {
            'order': 3,
            'code': 'M2.2.5.3',
            'label': 'FP Asesoría para informe final del trabajo académico',
            'stage_short': 'ASESORIA_BORRADOR',
            'stage_tab': 'BORRADOR',
            'actors': ['Tesista', 'Asesor'],
            'deliverables': ['Informe final del trabajo académico', 'Segundo reporte Turnitin', 'Informe de conformidad del asesor'],
            'exit_condition': 'Requisitos y conformidad del asesor registrados',
        },
        {
            'order': 4,
            'code': 'M2.2.5.4',
            'label': 'FP Evaluación del informe final del trabajo académico',
            'stage_short': 'EVALUACION_BORRADOR',
            'stage_tab': 'BORRADOR',
            'actors': ['3 Jurados Titulares', 'Accesitario 1 y 2 (en reserva)', 'Tesista', 'Secretaría'],
            'deliverables': ['Dictámenes de revisión final', 'Matriz de levantamiento', 'Estado Apto para Sustentación'],
            'approval_rule': '3/3 conformidades de los jurados titulares',
            'exit_condition': '3/3 conformidades y declaración formal de APTO PARA SUSTENTACIÓN',
        },
        {
            'order': 5,
            'code': 'M2.2.5.5',
            'label': 'FP Evaluación de la sustentación',
            'stage_short': 'SUSTENTACION',
            'stage_tab': 'SUSTENTACION',
            'actors': ['Presidente', 'Secretario', 'Vocal', 'Tesista'],
            'deliverables': ['Resolución de fecha y hora', 'Calificaciones individuales', 'Acta de Sustentación'],
            'exit_condition': 'Acta de Sustentación suscrita por el jurado',
        },
        {
            'order': 6,
            'code': 'M2.2.5.6',
            'label': 'FP Otorgamiento del título en segunda especialidad',
            'stage_short': 'OTORGAMIENTO',
            'stage_tab': 'OTORGAMIENTO',
            'actors': ['Tesista', 'Unidad de Posgrado', 'Consejo Universitario'],
            'deliverables': ['Constancia de repositorio institucional', 'Expediente administrativo', 'Diploma de Título de Segunda Especialidad'],
            'exit_condition': 'Emisión y registro del diploma de Título de Segunda Especialidad Profesional',
        },
    ],
}

# Normalización tolerante de programas existentes
_PROGRAM_ALIASES = {
    'maestría en psicología': LINE_M21,
    'maestria en psicologia': LINE_M21,
    'maestría': LINE_M21,
    'maestria': LINE_M21,
    'doctorado en psicología': LINE_M21,
    'doctorado en psicologia': LINE_M21,
    'doctorado': LINE_M21,
    'segunda especialidad profesional': LINE_M22,
    'segunda especialidad': LINE_M22,
    'especialidad profesional': LINE_M22,
    'especialidad': LINE_M22,
}

_LINE_LABELS = {
    LINE_M21: 'Maestrías y Doctorados',
    LINE_M22: 'Segunda Especialidad Profesional',
}


def normalize_program(program_type: Optional[str], default_line: str = LINE_M21) -> str:
    """Devuelve M2.1 o M2.2 a partir del texto del programa o línea."""
    if not program_type:
        return default_line
    key = str(program_type).strip().lower()
    if key in ('m2.1', 'm21', 'linea m2.1', 'línea m2.1'):
        return LINE_M21
    if key in ('m2.2', 'm22', 'linea m2.2', 'línea m2.2'):
        return LINE_M22

    exact = _PROGRAM_ALIASES.get(key)
    if exact:
        return exact

    if 'segunda especialidad' in key or 'especialidad profesional' in key or 'especialidad' in key:
        return LINE_M22
    if 'doctorado' in key or 'maestr' in key:
        return LINE_M21

    return default_line


def line_label(program_type_or_line: Optional[str]) -> str:
    line = normalize_program(program_type_or_line)
    return _LINE_LABELS.get(line, 'Posgrado UNHEVAL')


def subprocesses(program_type_or_line: Optional[str]) -> List[Dict[str, Any]]:
    line = normalize_program(program_type_or_line)
    return list(SUBPROCESOS_SGC.get(line, SUBPROCESOS_SGC[LINE_M21]))


def stage_label(program_type_or_line: Optional[str], order: int) -> Optional[str]:
    for item in subprocesses(program_type_or_line):
        if item['order'] == order:
            return item['label']
    return None


def deliverable_name(program_type_or_line: Optional[str], stage_key: str) -> str:
    """Devuelve el nombre del entregable (proyecto, borrador, sustentacion, otorgamiento)."""
    line = normalize_program(program_type_or_line)
    config = PROGRAM_CATALOG.get(line, PROGRAM_CATALOG[LINE_M21])
    return config['deliverables'].get(stage_key, 'Documento Académico')


def result_label(program_type: Optional[str]) -> str:
    """Denominación del resultado final según línea y programa."""
    line = normalize_program(program_type)
    if line == LINE_M22:
        return 'TÍTULO DE SEGUNDA ESPECIALIDAD PROFESIONAL'
    text = str(program_type or '').lower()
    if 'doctorado' in text:
        return 'GRADO ACADÉMICO DE DOCTOR'
    return 'GRADO ACADÉMICO DE MAESTRO'


def get_full_catalog() -> Dict[str, Any]:
    """Retorna el catálogo completo estructurado para consumo de APIs."""
    catalog = {}
    for line_code, data in PROGRAM_CATALOG.items():
        catalog[line_code] = {
            'line_code': line_code,
            'name': data['name'],
            'code_prefix': data['code_prefix'],
            'award_type': data['award_type'],
            'award_label': data['award_label'],
            'deliverables': data['deliverables'],
            'programs': data['programs'],
            'subprocesses': SUBPROCESOS_SGC[line_code],
            'jury_structure': {
                'titulares_count': 3,
                'accesitarios_count': 2,
                'total_count': 5,
                'titular_roles': ['PRESIDENTE', 'SECRETARIO', 'VOCAL'],
                'accesitario_roles': ['ACCESITARIO_1', 'ACCESITARIO_2'],
                'accesitarios_in_reserve': True,
                'approval_quorum': '3/3 conformidades de jurados titulares',
            },
        }
    return catalog


def public_config(program_type: Optional[str], academic_line: Optional[str] = None) -> Dict[str, Any]:
    """Bloque dinámico que se añade a las respuestas de /api/theses/."""
    line = academic_line if academic_line in ACADEMIC_LINES else normalize_program(program_type)
    config = PROGRAM_CATALOG.get(line, PROGRAM_CATALOG[LINE_M21])

    return {
        'academic_line': line,
        'academic_line_label': config['name'],
        'code_prefix': config['code_prefix'],
        'award_label': result_label(program_type),
        'deliverables': config['deliverables'],
        'subprocesses': subprocesses(line),
        'jury_structure': {
            'titulares': 3,
            'accesitarios': 2,
            'total': 5,
            'roles': ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO_1', 'ACCESITARIO_2'],
            'quorum_rule': '3/3 conformidades de jurados titulares',
        },
    }
