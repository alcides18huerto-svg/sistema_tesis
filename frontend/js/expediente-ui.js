/**
 * expediente-ui.js — Cabecera reutilizable del expediente de tesis.
 * ---------------------------------------------------------------------------
 * Resuelve tres necesidades de UX del flujo de 3 etapas:
 *   1. Barra horizontal de etapas (Proyecto → Borrador → Sustentación),
 *      resaltando la etapa activa y bloqueando visualmente las futuras.
 *   2. Tarjeta compacta de estado + semáforo de los 15 días hábiles.
 *   3. Punto único de renderizado para las páginas de etapa y el flujo.
 *
 * Depende de: js/ui.js (escapeHTML / refreshIcons). Si UI no está disponible,
 * el componente sigue funcionando con un escape mínimo.
 */
(function (window) {
    'use strict';

    const esc = (v) => (window.UI && window.UI.escapeHTML
        ? window.UI.escapeHTML(v ?? '')
        : String(v ?? '').replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c])));

    const FALLBACK_STAGES = [
        { order: 1, code: 'PROYECTO', name: 'Proyecto de Tesis', status: 'en_proceso' },
        { order: 2, code: 'BORRADOR', name: 'Borrador de Tesis', status: 'pendiente' },
        { order: 3, code: 'SUSTENTACION', name: 'Sustentación', status: 'pendiente' }
    ];

    const STAGE_SHORT = {
        PROYECTO: 'Proyecto',
        BORRADOR: 'Borrador',
        SUSTENTACION: 'Sustentación'
    };

    // Duración normativa de la etapa cuando la norma lo establece (informativa).
    // No reemplaza el plazo de 15 días hábiles de revisión del jurado.
    const STAGE_DURATION = {
        BORRADOR: '18 meses'
    };

    const STATUS = {
        pendiente: {
            label: 'Bloqueada',
            long: 'Pendiente de habilitación',
            icon: 'lock',
            badge: 'badge-neutral',
            tone: 'locked'
        },
        en_proceso: {
            label: 'En elaboración',
            long: 'En elaboración por el tesista',
            icon: 'pencil-line',
            badge: 'badge-primary',
            tone: 'active'
        },
        en_revision: {
            label: 'En revisión',
            long: 'En revisión por jurado',
            icon: 'clock',
            badge: 'badge-warning',
            tone: 'review'
        },
        observado: {
            label: 'Observado',
            long: 'Observado · Subsanación',
            icon: 'alert-triangle',
            badge: 'badge-danger',
            tone: 'observed'
        },
        completado: {
            label: 'Completada',
            long: 'Etapa completada',
            icon: 'check-circle-2',
            badge: 'badge-success',
            tone: 'done'
        }
    };

    function normStatus(value) {
        return String(value || '').trim().toLowerCase();
    }

    function statusInfo(status) {
        return STATUS[normStatus(status)] || STATUS.pendiente;
    }

    function fmtDate(value) {
        const raw = String(value || '').trim();
        const m = raw.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : raw;
    }

    function stageName(stage) {
        return STAGE_SHORT[stage && stage.code] || (stage && stage.name) || 'Etapa';
    }

    /**
     * Semáforo normativo de 15 días hábiles.
     * Acepta el objeto `deadline` que entrega StageFlowService._stage_deadline:
     * { state, color, remaining_days, overdue_days, due_date, plazo_dias_habiles }.
     */
    function slaInfo(deadline) {
        if (!deadline || !deadline.state) {
            return {
                tone: 'neutral',
                label: 'Sin plazo activo',
                detail: '',
                icon: 'calendar-clock',
                days: null
            };
        }

        const state = String(deadline.state).toUpperCase();
        const total = Number(deadline.plazo_dias_habiles
            || deadline.business_days_deadline
            || 15);
        const remaining = Number(deadline.remaining_days || 0);
        const overdue = Number(deadline.overdue_days || 0);
        const due = fmtDate(deadline.due_date || deadline.due_datetime);
        const dueText = due ? ` · vence ${due}` : '';

        if (state === 'VENCIDO' || deadline.is_overdue) {
            const days = Math.max(0, overdue);
            return {
                tone: 'danger',
                label: days > 0 ? `Vencido hace ${days} día${days === 1 ? '' : 's'} hábil${days === 1 ? '' : 'es'}` : 'Plazo vencido',
                detail: `Plazo de ${total} días hábiles${dueText}`,
                icon: 'alarm-clock',
                days: 0
            };
        }

        if (state === 'POR_VENCER') {
            const critical = String(deadline.color || '').toUpperCase() === 'ROJO'
                || remaining <= 2;
            const dueToday = deadline.is_due_today === true
                || (deadline.due_date && deadline.due_date === deadline.from_date);
            const label = remaining === 0 && dueToday
                ? 'Vence hoy'
                : `Quedan ${remaining} día${remaining === 1 ? '' : 's'} hábil${remaining === 1 ? '' : 'es'}`;
            return {
                tone: critical ? 'danger' : 'warning',
                label,
                detail: `Plazo de ${total} días hábiles${dueText}`,
                icon: critical ? 'alarm-clock' : 'clock',
                days: remaining
            };
        }

        return {
            tone: 'ok',
            label: `${remaining} día${remaining === 1 ? '' : 's'} hábil${remaining === 1 ? '' : 'es'} restante${remaining === 1 ? '' : 's'}`,
            detail: `Plazo de ${total} días hábiles${dueText}`,
            icon: 'calendar-check',
            days: remaining
        };
    }

    function orderedStages(flow) {
        const stages = flow && Array.isArray(flow.stages) && flow.stages.length
            ? flow.stages.slice()
            : FALLBACK_STAGES.slice();
        return stages.sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    }

    function currentStage(flow) {
        if (flow && flow.current_stage) return flow.current_stage;
        return orderedStages(flow).find((s) => normStatus(s.status) !== 'completado') || null;
    }

    function stepTone(stage) {
        const status = normStatus(stage.status);
        if (status === 'completado') return 'is-done';
        if (status === 'en_revision') return 'is-review';
        if (status === 'observado') return 'is-observed';
        if (status === 'pendiente') return 'is-locked';
        return 'is-open';
    }

    function markerIcon(tone) {
        if (tone === 'is-done') return '<i data-lucide="check" class="w-4 h-4"></i>';
        if (tone === 'is-locked') return '<i data-lucide="lock" class="w-3.5 h-3.5"></i>';
        if (tone === 'is-review') return '<i data-lucide="clock" class="w-4 h-4"></i>';
        if (tone === 'is-observed') return '<i data-lucide="alert-triangle" class="w-4 h-4"></i>';
        return '';
    }

    /**
     * Barra horizontal de las 3 etapas.
     * @param {object} flow  Respuesta de /stages/my/flow
     * @param {string} [activeCode]  Código de la etapa que se está viendo
     */
    function stepperHtml(flow, activeCode) {
        const stages = orderedStages(flow);
        const current = currentStage(flow);
        const currentCode = current ? current.code : null;

        const items = stages.map((stage, index) => {
            const status = normStatus(stage.status);
            const tone = stepTone(stage);
            const isActive = currentCode ? stage.code === currentCode : false;
            const isViewing = activeCode && stage.code === activeCode && !isActive;
            const info = statusInfo(status);
            const last = index === stages.length - 1;

            return `<li class="exp-step ${tone}${isActive ? ' is-active' : ''}${isViewing ? ' is-viewing' : ''}"
                        ${isActive ? 'aria-current="step"' : ''}>
                <div class="exp-step-top">
                    <span class="exp-step-dot">
                        ${markerIcon(tone) || `<span>${esc(stage.order || index + 1)}</span>`}
                    </span>
                    ${last ? '' : '<span class="exp-step-line" aria-hidden="true"></span>'}
                </div>
                <div class="exp-step-body">
                    <p class="exp-step-kicker">Etapa ${esc(stage.order || index + 1)}</p>
                    <p class="exp-step-name">${esc(stageName(stage))}</p>
                    <span class="badge ${info.badge} exp-step-badge">${esc(info.label)}</span>
                </div>
            </li>`;
        }).join('');

        return `<ol class="exp-stepper" aria-label="Etapas del expediente">${items}</ol>`;
    }

    function statusCardHtml(flow, activeCode) {
        const current = currentStage(flow);
        if (!current) return '';
        const info = statusInfo(current.status);
        const viewed = activeCode
            ? orderedStages(flow).find((s) => s.code === activeCode)
            : null;
        const hint = viewed && viewed.code !== current.code
            ? `Viendo Etapa ${viewed.order || ''} · ${viewed.name || stageName(viewed)}`
            : (current.name || stageName(current));

        return `<div class="exp-status-card tone-${info.tone}">
            <span class="exp-status-icon"><i data-lucide="${info.icon}" class="w-5 h-5"></i></span>
            <div class="min-w-0">
                <p class="exp-status-label">Estado actual del expediente</p>
                <p class="exp-status-value">${esc(info.long)}</p>
                <p class="exp-status-hint">${esc(hint)}</p>
            </div>
        </div>`;
    }

    function slaCardHtml(flow) {
        const current = currentStage(flow);
        const sla = slaInfo(current && current.deadline);

        return `<div class="exp-sla-card sla-${sla.tone}" role="status"
                     aria-label="Plazo de 15 días hábiles: ${esc(sla.label)}">
            <span class="exp-sla-icon"><i data-lucide="${sla.icon}" class="w-5 h-5"></i></span>
            <div class="min-w-0">
                <p class="exp-sla-label">Semáforo de 15 días hábiles</p>
                <p class="exp-sla-value">${esc(sla.label)}</p>
                ${sla.detail ? `<p class="exp-sla-hint">${esc(sla.detail)}</p>` : ''}
            </div>
        </div>`;
    }

    /**
     * Contador específico de la subsanación: cuando la etapa está en estado
     * `observado`, el jurado ya emitió observaciones y el plazo de 15 días
     * hábiles para corregir vuelve a correr desde la fecha de la observación.
     */
    function subsanacionInfo(stage) {
        const st = String((stage && stage.status) || '').trim().toLowerCase();
        if (st !== 'observado') return null;
        const deadline = stage && stage.deadline;
        const total = Number((deadline && (deadline.plazo_dias_habiles || deadline.business_days_deadline)) || 15);
        const remaining = Number((deadline && deadline.remaining_days) || 0);
        const overdue = Number((deadline && deadline.overdue_days) || 0);
        const expired = String((deadline && deadline.state) || '').toUpperCase() === 'VENCIDO';
        const tone = expired || overdue > 0 ? 'danger' : (remaining <= 2 ? 'warning' : 'ok');
        const label = overdue > 0
            ? `Subsanación vencida · ${overdue} día${overdue === 1 ? '' : 's'} hábil${overdue === 1 ? '' : 'es'}`
            : `Te quedan ${remaining} día${remaining === 1 ? '' : 's'} hábil${remaining === 1 ? '' : 'es'} para corregir`;
        const dueText = deadline && deadline.due_date
            ? ` · vence ${fmtDate(deadline.due_date)}`
            : '';
        return {
            active: true,
            tone,
            label,
            detail: `Subsanación: Plazo de ${total} días hábiles${dueText}`,
            days: overdue > 0 ? overdue : remaining,
            total,
            remaining,
            overdue,
            stageCode: stage ? stage.code : null
        };
    }

    /**
     * Lista detallada del feedback del jurado: categoría, contenido, fecha y
     * autor. Orden descendente por fecha (lo más reciente primero).
     */
    function subsanacionFeedbackHtml(stage, observations) {
        const obs = (Array.isArray(observations) ? observations : [])
            .filter((o) => o && o.content)
            .slice()
            .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

        if (!obs.length) {
            return `<div class="subsanacion-empty">
                <i data-lucide="info" class="w-4 h-4"></i>
                <p class="text-xs text-slate-500">Aún no se registran observaciones para esta etapa.</p>
            </div>`;
        }

        return `<ul class="subsanacion-feedback stack-sm">${obs.map((o) => `
            <li class="subsanacion-feedback-item" data-observation-id="${esc(o.id || '')}">
                <div class="flex flex-wrap items-center gap-2 mb-1">
                    <span class="badge badge-warning text-[10px]">${esc(o.category || 'general')}</span>
                    <span class="text-[10px] text-slate-400">${esc(o.author_role || 'jurado')}</span>
                    <span class="text-[10px] text-slate-400">${esc(o.created_at || '')}</span>
                </div>
                <p class="text-sm text-slate-700">${esc(o.content)}</p>
            </li>`).join('')}</ul>`;
    }

    /**
     * Panel derecho de la vista dividida de subsanación: contador de días
     * hábiles ("Te quedan X días hábiles para corregir"), formulario de subida
     * de la nueva versión corregida y la matriz de levantamiento de observaciones.
     */
    function subsanacionPanelHtml(stage, flow, prefix) {
        const info = subsanacionInfo(stage);
        if (!info) return '';
        const thesisDocs = (flow && flow.thesis && Array.isArray(flow.thesis.documents)) ? flow.thesis.documents : [];
        const docs = (window.StageDocuments && typeof window.StageDocuments.documentsForStage === 'function')
            ? window.StageDocuments.documentsForStage(stage, flow && flow.thesis)
            : (Array.isArray(stage.documents) ? stage.documents : thesisDocs);
        const submitId = `${prefix}SubsanacionSubmitBtn`;
        const submitHtml = `<button type="button" class="btn btn-primary w-full" id="${submitId}" data-subsanacion-submit="1">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>Enviar corrección a revisión</span>
        </button>`;
        const upload = (window.StageDocuments && typeof window.StageDocuments.uploadFieldsHtml === 'function')
            ? window.StageDocuments.uploadFieldsHtml(stage.code, docs, {
                observado: true,
                stageStatus: 'observado',
                canUpload: true,
                requestKey: `${flow && flow.thesis ? flow.thesis.id : ''}:${stage.id}:SUBSANACION`,
                thesisId: flow && flow.thesis ? flow.thesis.id : null,
                 stageId: stage.id,
                 thesis: (flow && flow.thesis) || null,
                 session: window.UI && typeof window.UI.session === 'function' ? window.UI.session() : null,
                 hideLauncher: true,
                 footerHtml: submitHtml
             })
            : '';
        return `<div class="subsanacion-panel">
            <div class="subsanacion-countdown sla-${info.tone}">
                <span class="exp-sla-icon"><i data-lucide="alarm-clock" class="w-5 h-5"></i></span>
                <div class="min-w-0">
                    <p class="exp-sla-label">Subsanación · Plazo 15 días hábiles</p>
                    <p class="exp-sla-value">${esc(info.label)}</p>
                    <p class="exp-sla-hint">${esc(info.detail)}</p>
                </div>
            </div>
            ${upload ? `<div class="subsanacion-upload">${upload}</div>` : ''}
            ${upload ? '' : submitHtml}
        </div>`;
    }


    /**
     * Cabecera completa: identificación, stepper, estado y semáforo.
     */
    function headerHtml(flow, activeCode) {
        const thesis = (flow && flow.thesis) || {};
        const stages = orderedStages(flow);
        const current = currentStage(flow);
        const allDone = !current;
        const stage = (activeCode && stages.find((s) => s.code === activeCode))
            || current
            || stages[stages.length - 1]
            || null;
        const info = allDone ? STATUS.completado : statusInfo(stage && stage.status);
        const pct = Math.max(0, Math.min(100, Number(flow && flow.progress_percent || 0)));
        const order = stage ? (stage.order || 1) : 1;
        const duration = STAGE_DURATION[stage && stage.code];

        return `<section class="exp-header card">
            <div class="exp-header-top">
                <div class="min-w-0">
                    <h1 class="exp-title">${esc(thesis.title || 'Expediente de tesis')}</h1>
                    <p class="exp-subtitle">
                        ${allDone
                            ? 'Flujo de 3 etapas completado'
                            : `Etapa ${esc(order)} de 3 · ${esc(stage ? (stage.name || stageName(stage)) : '')} · ${esc(info.long)}`}
                    </p>
                </div>
                <div class="exp-header-actions">
                    ${duration ? `<span class="badge badge-neutral exp-header-badge">
                        <i data-lucide="calendar-clock" class="w-3 h-3 mr-1"></i>Duración de la etapa: ${esc(duration)}
                    </span>` : ''}
                    <span class="badge ${info.badge} exp-header-badge">
                        <i data-lucide="${info.icon}" class="w-3 h-3 mr-1"></i>${esc(info.long)}
                    </span>
                    <a class="btn btn-outline btn-sm" href="flujo-etapas.php">
                        <i data-lucide="list-checks" class="w-3.5 h-3.5"></i><span>Ver flujo completo</span>
                    </a>
                </div>
            </div>

            <div class="exp-stepper-wrap">
                ${stepperHtml(flow, activeCode)}
            </div>

            <div class="exp-progress-head">
                <span>Avance general del expediente</span>
                <strong>${pct}%</strong>
            </div>
            <div class="progress h-1.5 exp-progress-bar"><span style="width:${pct}%"></span></div>

            <div class="exp-summary-grid">
                ${statusCardHtml(flow, activeCode)}
                ${slaCardHtml(flow)}
            </div>
        </section>`;
    }

    function renderHeader(container, flow, activeCode) {
        if (!container) return;
        container.innerHTML = headerHtml(flow, activeCode);
        if (window.UI && typeof window.UI.refreshIcons === 'function') {
            window.UI.refreshIcons();
        }
    }

    window.ExpedienteUI = {
        STATUS,
        STAGE_SHORT,
        statusInfo,
        slaInfo,
        subsanacionInfo,
        subsanacionFeedbackHtml,
        subsanacionPanelHtml,
        currentStage,
        orderedStages,
        stepperHtml,
        statusCardHtml,
        slaCardHtml,
        headerHtml,
        renderHeader
    };
})(window);
