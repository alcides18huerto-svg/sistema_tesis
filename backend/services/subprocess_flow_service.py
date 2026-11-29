"""
Flujo de los seis subprocesos SGC M2.1.5 / M2.2.5 — FASE 2.

Los estados se DERIVAN de las etapas reales del expediente (thesis_stages,
evaluaciones, resolución y repositorio). Este servicio es de solo lectura:
no crea atajos ni habilita etapas; respeta los bloqueos ya implementados en
StageFlowService / StageTransitionService.
"""
from backend.extensions import db
from backend.models.thesis_stage import ThesisStage
from backend.utils import academic_config

# Orden de los 6 subprocesos respecto a las 3 etapas operativas.
_STAGE_FOR_ORDER = {1: 'PROYECTO', 2: 'PROYECTO',
                    3: 'BORRADOR', 4: 'BORRADOR',
                    5: 'SUSTENTACION', 6: 'SUSTENTACION'}


def _estado_subproceso(thesis, order, stages_by_code, previous_done):
    """Devuelve (estado, detalle) para un subproceso."""
    code = _STAGE_FOR_ORDER.get(order)
    stage = stages_by_code.get(code)

    if order == 6:
        # Otorgamiento: depende del cierre de la sustentación y del repositorio.
        deposito = getattr(thesis, 'repository_status', 'PENDIENTE')
        if str(deposito).upper() == 'DEPOSITADO':
            return 'completado', 'Repositorio institucional registrado.'
        if not previous_done:
            return 'bloqueado', 'Requiere sustentación aprobada.'
        if getattr(thesis, 'status', '') in ('SUSTENTADO', 'APROBADO'):
            return 'en_tramite', 'Expediente apto; pendiente de trámite administrativo.'
        return 'habilitado', 'Habilitado para verificación documental final.'

    if stage is None:
        return ('bloqueado', 'Etapa del expediente no inicializada.') if not previous_done \
            else ('habilitado', 'Habilitado para iniciar.')

    estatus = (stage.status or 'pendiente').lower()

    if estatus == 'completado':
        return 'completado', 'Subproceso concluido y registrado.'
    if estatus == 'observado':
        if order % 2 == 1:  # asesoría del tesista
            return 'subsanacion', 'El tesista debe presentar la versión corregida.'
        return 'observado', 'Con observaciones del jurado; requiere nueva revisión.'
    if estatus in ('en_proceso', 'en_revision'):
        return 'en_tramite', 'En trámite según el estado real del expediente.'
    if not previous_done:
        return 'bloqueado', 'Requiere la aprobación del subproceso anterior.'
    return 'habilitado', 'Habilitado para iniciar.'


def get_flow(thesis):
    """Construye el estado de los 6 subprocesos para una tesis."""
    stages = ThesisStage.query.filter_by(thesis_id=thesis.id).all()
    by_code = {s.code: s for s in stages}
    # El orden y las denominaciones dependen de la línea académica real de la
    # tesis; no del texto libre de program_type (que puede quedar heredado).
    config = academic_config.public_config(
        getattr(thesis, 'program_type', None),
        academic_line=getattr(thesis, 'academic_line', None),
    )
    items = []
    all_done = True

    # Orden estricto 1..6, independientemente del orden del catálogo.
    for base in sorted(config['subprocesses'], key=lambda x: x['order']):
        order = base['order']
        previous_done = all_done
        estado, detalle = _estado_subproceso(thesis, order, by_code, previous_done)
        if estado != 'completado':
            all_done = False
        stage = by_code.get(base.get('stage_tab') or _STAGE_FOR_ORDER.get(order))
        items.append({
            **base,
            'status': estado,
            'detail': detalle,
            'blocked': estado == 'bloqueado',
            'submitted_at': stage.submitted_at.strftime('%Y-%m-%d %H:%M') if stage and stage.submitted_at else None,
            'completed_at': stage.completed_at.strftime('%Y-%m-%d %H:%M') if stage and stage.completed_at else None,
        })

    current = next((i for i in items if i['status'] not in ('completado',)), items[-1])
    return {
        'thesis_id': thesis.id,
        'academic_line': config['academic_line'],
        'academic_line_label': config['academic_line_label'],
        'result_label': config.get('result_label') or config.get('award_label') or '',
        'progress_percent': round(sum(1 for i in items if i['status'] == 'completado') / 6 * 100),
        'current_order': current['order'],
        'subprocesses': items,
    }
