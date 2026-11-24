/**
 * etapa-common.js — Componente compartido para las tres etapas del módulo Tesista.
 * ------------------------------------------------------------
 * Renderiza de forma reutilizable: cabecera de etapa, barra de progreso,
 * documentos requeridos con zona de carga, acciones (enviar a revisión /
 * responder observaciones), lista de observaciones, plazo/línea de tiempo
 * e historial de eventos.
 *
 * Depende de: js/api.js, js/ui.js.
 */
(function (window) {
    'use strict';

    const STATUS_INFO = {
        pendiente:   { label: 'Pendiente',          badge: 'badge-neutral',  icon: 'clock',            tone: 'text-slate-500' },
        en_proceso:  { label: 'En proceso',         badge: 'badge-primary',  icon: 'loader',           tone: 'text-[#14532d]' },
        en_revision: { label: 'En revisión',        badge: 'badge-warning',  icon: 'clock',            tone: 'text-amber-600' },
        observado:   { label: 'Observado',          badge: 'badge-danger',   icon: 'alert-triangle',   tone: 'text-rose-600' },
        completado:  { label: 'Completado',         badge: 'badge-success',  icon: 'check-circle-2',   tone: 'text-emerald-600' }
    };

    const esc = (v) => window.UI.escapeHTML(v ?? '');

    /* ------------------------------------------------------------------ */
    /* Cabecera de etapa con barra de progreso                            */
    /* ------------------------------------------------------------------ */
    function renderStageHeader(container, stage, thesis, progressPct) {
        if (!container) return;
        const info = STATUS_INFO[stage.status] || STATUS_INFO.pendiente;
        const canStart = stage.status === 'en_proceso' || stage.status === 'observado';
        const blocked = stage.status === 'pendiente';

        container.innerHTML = `
        <section class="card card-pad stage-header relative overflow-hidden">
            <div class="absolute inset-y-0 left-0 w-1.5"
                 style="background:${blocked ? '#cbd5e1' : info.tone === 'text-emerald-600' ? '#15803d' : '#14532d'}"></div>
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="eyebrow text-[10px] uppercase tracking-wider">Etapa ${stage.order} de 3</span>
                        <span class="badge ${info.badge} shrink-0">
                            <i data-lucide="${info.icon}" class="w-3 h-3 mr-1"></i>${esc(info.label)}
                        </span>
                    </div>
                    <h2 class="text-lg sm:text-xl font-bold text-slate-900 leading-tight">${esc(stage.name)}</h2>
                    <p class="text-sm text-slate-600 mt-1">
                        ${stageDescription(stage.code, stage.status, thesis)}
                    </p>
                </div>
                <div class="text-right hidden sm:block">
                    <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Progreso de la etapa</div>
                    <div class="progress h-2"><span style="width:${progressPct}%;background-color:${progressColor(info, blocked)}"></span></div>
                    <div class="text-sm font-bold mt-1 ${info.tone}">${progressPct}%</div>
                </div>
            </div>
            ${blocked ? renderBlockedNotice(stage.order) : ''}
        </section>`;
        window.UI.refreshIcons();
    }

    function progressColor(info, blocked) {
        if (blocked) return '#cbd5e1';
        if (info.badge.includes('success')) return '#15803d';
        if (info.badge.includes('warning')) return '#d97706';
        if (info.badge.includes('danger')) return '#dc2626';
        return '#14532d';
    }

    function stageDescription(code, status, thesis) {
        const byCode = {
            PROYECTO:   'Registro del proyecto de tesis, designación de asesor y jurados, y solicitud de resolución de aprobación.',
            BORRADOR:   'Presentación del borrador, evaluación del jurado, observaciones, programación y acta de sustentación.',
            SUSTENTACION: 'Entrega de la versión definitiva, validaciones y depósito en el repositorio institucional.',
        };
        const byStatus = {
            pendiente:   'Esperando la aprobación de la etapa anterior para iniciar.',
            en_proceso:  'Puedes subir documentos y enviar la etapa a revisión.',
            en_revision: 'La etapa está siendo evaluada. Espera el dictamen.',
            observado:   'Hay observaciones pendientes. Corrige y vuelve a enviar.',
            completado:  'Etapa aprobada y con visto bueno de Secretaría.',
        };
        return byStatus[status] || byCode[code] || '';
    }

    function renderBlockedNotice(order) {
        const prev = order === 2 ? 'la Etapa 1 (Proyecto de Tesis)' : 'la Etapa 2 (Borrador y Sustentación)';
        return `
        <div class="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <div class="flex items-start gap-3">
                <div class="shrink-0 mt-0.5"><i data-lucide="lock" class="w-5 h-5 text-amber-600"></i></div>
                <div class="min-w-0">
                    <p class="text-sm font-semibold text-amber-800">Etapa bloqueada temporalmente</p>
                    <p class="text-xs text-amber-700 mt-0.5">
                        No se puede iniciar hasta que <strong>${esc(prev)}</strong> esté aprobada con visto bueno de Secretaría.
                    </p>
                </div>
            </div>
        </div>`;
    }

    /* ------------------------------------------------------------------ */
    /* Documentos requeridos con zona de carga                            */
    /* ------------------------------------------------------------------ */
    function renderDocuments(container, stage, thesisId, role, onUploadReload) {
        if (!container) return;
        const docs = Array.isArray(stage.documents) ? stage.documents : [];
        const canUpload = role === 'ESTUDIANTE' && (stage.status === 'en_proceso' || stage.status === 'observado');

        let docsHtml = '';
        if (docs.length) {
            docsHtml = docs.map(d => `
            <li class="list-item">
                <div class="flex items-center justify-between gap-3 min-w-0">
                    <div class="flex items-center gap-3 min-w-0">
                        <i data-lucide="file-text" class="w-4 h-4 shrink-0 text-[#14532d]"></i>
                        <div class="min-w-0">
                            <p class="truncate text-xs font-semibold text-slate-700" title="${esc(d.name)}">${esc(d.name)}</p>
                            <span class="text-[10px] text-slate-400">${esc(d.type || 'PDF')} · ${esc(d.uploaded_at || '')}</span>
                        </div>
                    </div>
                    <a href="../proxy.php?path=/api/documents/file/${d.id}&download=1" class="btn btn-outline btn-sm" download>
                        <i data-lucide="download" class="w-3 h-3"></i><span>Descargar</span>
                    </a>
                </div>
            </li>`).join('');
        } else {
            docsHtml = `<li class="text-xs text-slate-400 text-center py-3">Sin documentos cargados aún.</li>`;
        }

        const uploadZone = canUpload ? `
        <div class="mt-4">
            <label class="dropzone" data-dropzone tabindex="0" role="button">
                <div class="dropzone-icon"><i data-lucide="upload-cloud" class="w-6 h-6 text-[#14532d]"></i></div>
                <p class="dropzone-title">Subir documento de esta etapa</p>
                <p class="dropzone-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                <input type="file" accept=".pdf,.doc,.docx" data-file-input>
            </label>
        </div>` : '';

        container.innerHTML = `
        <section class="card card-pad">
            <div class="card-header">
                <div class="section-title">
                    <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                    Documentos requeridos
                </div>
                <span class="text-[11px] font-medium text-slate-400">
                    ${docs.length} adjunto${docs.length !== 1 ? 's' : ''}
                </span>
            </div>
            <div class="card-body">
                <ul class="stack-sm">${docsHtml}</ul>
                ${uploadZone}
            </div>
        </section>`;
        window.UI.refreshIcons();

        if (canUpload) {
            const input = container.querySelector('[data-file-input]');
            const dropzone = container.querySelector('[data-dropzone]');
            if (input && dropzone) {
                const openPicker = () => input.click();
                dropzone.addEventListener('click', openPicker);
                dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } });
                input.addEventListener('change', async () => {
                    if (!input.files[0]) return;
                    const file = input.files[0];
                    if (!/\.(pdf|doc|docx)$/i.test(file.name || '') || file.size > 20 * 1024 * 1024) {
                        window.UI.notify('Formato no válido o archivo mayor a 20 MB. Use PDF, DOC o DOCX.', 'error');
                        input.value = '';
                        return;
                    }
                    const fd = new FormData();
                    fd.append('file', input.files[0]);
                    const data = await (window.services?.stages?.uploadDocument(thesisId, stage.id, input.files[0]) || api.post(`/stages/thesis/${thesisId}/stages/${stage.id}/documents`, fd));
                    if (data && data.error) { window.UI.notify(data.error || 'Error al subir', 'error'); }
                    else { window.UI.notify('Documento subido', 'success'); input.value = ''; if (onUploadReload) onUploadReload(); }
                });
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Acciones según el estado de la etapa                               */
    /* ------------------------------------------------------------------ */
    function renderActions(container, stage, thesisId, role, handlers) {
        if (!container) return;
        const isEstudiante = role === 'ESTUDIANTE';
        const canSubmit = isEstudiante && (stage.status === 'en_proceso' || stage.status === 'observado') && stage.documents && stage.documents.length > 0;
        const canRespond = isEstudiante && stage.status === 'observado';

        let buttonsHtml = '';
        if (canSubmit) {
            buttonsHtml += `<button type="button" class="btn btn-primary" data-action="submit-stage">
                <i data-lucide="send" class="w-4 h-4"></i><span>Enviar a revisión</span>
            </button>`;
        }
        if (canRespond) {
            buttonsHtml += `<button type="button" class="btn btn-outline" data-action="respond-obs">
                <i data-lucide="edit-3" class="w-4 h-4"></i><span>Responder observaciones</span>
            </button>`;
        }
        if (handlers.extraButtons) {
            buttonsHtml += handlers.extraButtons(stage, thesisId);
        }
        if (!buttonsHtml && stage.status === 'pendiente') {
            buttonsHtml = `<span class="badge badge-neutral">Esperando habilitación</span>`;
        }
        if (!buttonsHtml && stage.status === 'en_revision') {
            buttonsHtml = `<span class="badge badge-primary"><span class="status-dot"></span>En revisión por el evaluador</span>`;
        }
        if (!buttonsHtml && stage.status === 'completado') {
            buttonsHtml = `<span class="badge badge-success"><i data-lucide="check" class="w-3 h-3"></i>Etapa completada</span>`;
        }

        container.innerHTML = `
        <section class="card card-pad">
            <div class="card-header">
                <div class="section-title">
                    <i data-lucide="play-circle" class="w-4 h-4 text-slate-500"></i>
                    Acciones disponibles
                </div>
            </div>
            <div class="card-body">
                <div class="flex flex-wrap gap-2">${buttonsHtml}</div>
            </div>
        </section>`;
        window.UI.refreshIcons();

        container.querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.dataset.action;
                if (action === 'submit-stage' && handlers.onSubmit) await handlers.onSubmit(stage.id);
                else if (action === 'respond-obs' && handlers.onRespond) await handlers.onRespond();
                else if (action.startsWith('custom-') && handlers.onCustom) await handlers.onCustom(action, stage, thesisId);
            });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Observaciones                                                      */
    /* ------------------------------------------------------------------ */
    function renderObservations(container, stage) {
        if (!container) return;
        const obs = Array.isArray(stage.observations) ? stage.observations : [];

        let itemsHtml = '';
        if (obs.length) {
            itemsHtml = obs.map(o => `
            <li class="list-item">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="badge badge-warning text-[10px]">${esc(o.category)}</span>
                        <span class="text-[10px] text-slate-400">${esc(o.author_role || '')}</span>
                    </div>
                    <p class="text-sm text-slate-700">${esc(o.content)}</p>
                    <p class="text-[10px] text-slate-400">${esc(o.created_at || '')}</p>
                </div>
            </li>`).join('');
        } else {
            itemsHtml = `<li class="text-xs text-slate-400 text-center py-3">Sin observaciones registradas.</li>`;
        }

        container.innerHTML = `
        <section class="card card-pad">
            <div class="card-header">
                <div class="section-title">
                    <i data-lucide="message-square-warning" class="w-4 h-4 text-slate-500"></i>
                    Observaciones
                    <span class="badge badge-${obs.length ? 'warning' : 'neutral'} shrink-0">${obs.length}</span>
                </div>
            </div>
            <div class="card-body">
                <ul class="stack-sm">${itemsHtml}</ul>
            </div>
        </section>`;
        window.UI.refreshIcons();
    }

    /* ------------------------------------------------------------------ */
    /* Línea de tiempo / historial de eventos                             */
    /* ------------------------------------------------------------------ */
    function renderTimeline(container, events) {
        if (!container) return;
        const evts = Array.isArray(events) ? events : [];
        let itemsHtml = '';
        if (evts.length) {
            itemsHtml = evts.map(e => `
            <li class="flex gap-3">
                <span class="shrink-0 mt-1"><span class="flex w-4 h-4 rounded-full bg-[#15803d] items-center justify-center"><span class="w-1.5 h-1.5 rounded-full bg-white"></span></span></span>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="text-xs font-bold text-slate-800">${esc(e.description)}</p>
                        <span class="text-[11px] text-slate-400">${esc(e.created_at || '')}</span>
                    </div>
                    ${e.actor_role ? `<p class="text-[10px] text-slate-500 mt-0.5">${esc(e.actor_role)} · ${esc(e.event_type || '')}</p>` : ''}
                </div>
            </li>`).join('');
        } else {
            itemsHtml = `<li class="text-xs text-slate-400 text-center py-4">Sin movimientos registrados.</li>`;
        }
        container.innerHTML = `<ul class="stack">${itemsHtml}</ul>`;
        window.UI.refreshIcons();
    }

    /* ------------------------------------------------------------------ */
    /* Tarjeta resumen para el dashboard                                  */
    /* ------------------------------------------------------------------ */
    function renderDashboardCard(stage, thesis, progressPct, onClick) {
        const info = STATUS_INFO[stage.status] || STATUS_INFO.pendiente;
        const blocked = stage.status === 'pendiente' && stage.order > 1;
        const accent = blocked ? '#cbd5e1' : (info.badge.includes('success') ? '#15803d' : info.badge.includes('warning') ? '#d97706' : '#14532d');

        return `
        <article class="card relative overflow-hidden p-5 stage-card" style="cursor:${onClick ? 'pointer' : 'default'};" ${onClick ? `onclick="window.location.href='${onClick}'"` : ''}>
            <span class="absolute inset-y-0 left-0 w-1.5" style="background:${accent}"></span>
            <div class="flex items-start justify-between gap-4">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 mb-2">
                        <span class="text-[10px] font-bold uppercase tracking-wide text-slate-400">Etapa ${stage.order} de 3</span>
                        <span class="badge ${info.badge} shrink-0">${esc(info.label)}</span>
                    </div>
                    <h3 class="text-base sm:text-lg font-bold text-slate-900 leading-snug">${esc(stage.name)}</h3>
                    <p class="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        ${stageShortDesc(stage.code)}
                    </p>
                    ${blocked ? `
                    <div class="mt-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                        <p class="text-[10px] font-semibold text-amber-700">
                            <i data-lucide="lock" class="w-3 h-3 inline mr-1"></i>Bloqueada: completa la etapa anterior
                        </p>
                    </div>` : ''}
                </div>
                <div class="text-right hidden sm:block">
                    <div class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Avance</div>
                    <div class="progress h-1.5"><span style="width:${progressPct}%;background-color:${progressColor(info, blocked)}"></span></div>
                    <div class="text-sm font-bold mt-1 ${info.tone}">${progressPct}%</div>
                </div>
            </div>
            <div class="mt-4 border-t border-slate-100 pt-4 flex items-center justify-between gap-3">
                <span class="text-[10px] font-medium text-slate-500">
                    ${stage.documents && stage.documents.length ? stage.documents.length + ' doc.' : 'Sin docs'}
                </span>
                <span class="text-[10px] font-medium text-slate-500">
                    ${esc(thesis && thesis.expediente_code ? thesis.expediente_code : '—')}
                </span>
            </div>
        </article>`;
    }

    function stageShortDesc(code) {
        return {
            PROYECTO:    'Registro del proyecto, asesor, jurados y resolución de aprobación.',
            BORRADOR:    'Borrador, evaluación del jurado, sustentación y acta.',
            SUSTENTACION: 'Versión definitiva, publicación y repositorio institucional.'
        }[code] || '';
    }

    /* ------------------------------------------------------------------ */
    /* API pública                                                        */
    /* ------------------------------------------------------------------ */
    window.EtapaCommon = {
        STATUS_INFO,
        renderStageHeader,
        renderDocuments,
        renderActions,
        renderObservations,
        renderTimeline,
        renderDashboardCard,
        esc
    };
})(window);
