/**
 * seguimiento-etapas.js — Seguimiento por etapa para el Tesista.
 * Muestra en qué punto del procedimiento está cada una de las 3 etapas:
 * presentación, recepción, jurado asignado, revisión, dictamen, observaciones
 * y quién tiene actualmente el expediente.
 * Datos: GET /api/stages/my/flow (+ GET /api/juries/thesis/{id} opcional).
 */
(function (window) {
    'use strict';

    const ROOT_ID = 'seguimientoEtapas';

    const STAGE_INFO = {
        PROYECTO: { n: 1, label: 'Proyecto de Tesis' },
        BORRADOR: { n: 2, label: 'Borrador de Tesis' },
        SUSTENTACION: { n: 3, label: 'Sustentación' },
    };

    const STATUS = {
        pendiente:   { label: 'Pendiente',   badge: 'badge-neutral', icon: 'circle' },
        en_proceso:  { label: 'En proceso',  badge: 'badge-primary', icon: 'loader' },
        en_revision: { label: 'En revisión', badge: 'badge-warning', icon: 'clock' },
        observado:   { label: 'Observado',   badge: 'badge-danger',  icon: 'message-square-warning' },
        completado:  { label: 'Aprobado',    badge: 'badge-success', icon: 'check-circle-2' },
    };

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function statusOf(stage) {
        return STATUS[stage && stage.status] || STATUS.pendiente;
    }

    /** Barra gráfica del estado normativo: Registro → Revisión → Subsanación → Aprobado. */
    function pipelineHtml(status) {
        const pasos = ['Registro', 'Revisión', 'Subsanación', 'Aprobado'];
        const indice = {
            pendiente: 0, en_proceso: 0, en_revision: 1, observado: 2, completado: 3,
        }[status] ?? 0;
        return `<div class="flex items-center gap-1 mt-3" aria-label="Estado del procedimiento">
            ${pasos.map((nombre, i) => `
                ${i > 0 ? '<span class="flex-1 h-0.5 ' + (i <= indice ? 'bg-emerald-400' : 'bg-slate-200') + '"></span>' : ''}
                <span class="px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${i === indice
                    ? 'bg-emerald-600 text-white'
                    : i < indice ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}">
                    ${esc(nombre)}
                </span>`).join('')}
        </div>`;
    }

    function ownerOf(stage) {
        switch (stage && stage.status) {
            case 'en_revision': return { label: 'Jurado evaluador', icon: 'users' };
            case 'observado':   return { label: 'Tesista — subsanación pendiente', icon: 'user-edit' };
            case 'completado':  return { label: 'Secretaría académica', icon: 'building-2' };
            default:            return { label: 'Tesista', icon: 'user' };
        }
    }

    function milestone(label, value, done, icon) {
        return `<li class="flex items-start gap-2.5 py-1.5">
            <span class="shrink-0 mt-0.5">
                <i data-lucide="${done ? 'check-circle-2' : 'circle'}" class="w-3.5 h-3.5 ${done ? 'text-emerald-600' : 'text-slate-300'}"></i>
            </span>
            <div class="min-w-0 flex-1">
                <p class="text-[11px] font-semibold text-slate-700">${esc(label)}</p>
                <p class="text-[10px] text-slate-400">${esc(value || 'Pendiente')}</p>
            </div>
            ${icon ? `<i data-lucide="${icon}" class="w-3.5 h-3.5 text-slate-300 shrink-0"></i>` : ''}
        </li>`;
    }

    function stageCard(stage, index, juryCount, activeCode) {
        const info = STAGE_INFO[stage.code] || { n: index, label: stage.name || 'Etapa' };
        const st = statusOf(stage);
        const owner = ownerOf(stage);
        const isActive = stage.code === activeCode;
        const obs = Array.isArray(stage.observations) ? stage.observations : [];
        const docs = Array.isArray(stage.documents) ? stage.documents : [];
        const submitted = stage.submitted_at || null;
        const received = stage.validated_at
            || (submitted && docs.length ? submitted : (docs.length ? 'Documentos recibidos' : null));
        const reviewed = stage.status === 'en_revision'
            ? 'En revisión por el jurado'
            : stage.status === 'completado'
                ? 'Dictamen registrado'
                : stage.status === 'observado'
                    ? 'Dictamen con observaciones'
                    : null;
        const milestonesHtml = [
            milestone('Fecha de presentación', submitted, !!submitted, 'calendar-check'),
            milestone('Recepción por Secretaría', received, !!received, 'inbox'),
            milestone('Asignación de jurado', juryCount ? `${juryCount} jurado(s) asignado(s)` : null, juryCount > 0, 'scale'),
            milestone('Estado de revisión', reviewed, stage.status === 'completado', 'clipboard-check'),
            milestone('Observaciones recibidas', obs.length ? `${obs.length} observación(es)` : 'Sin observaciones', obs.length > 0, 'message-square'),
        ].join('');

        const detail = stage.checklist && Array.isArray(stage.checklist.items)
            ? stage.checklist.items.filter(i => i.uploaded).length + '/' + stage.checklist.items.length + ' documentos'
            : docs.length + ' documento(s)';

        return `
        <article class="card p-5 border ${isActive ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-slate-200'} bg-white shadow-sm">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                    <span class="flex items-center justify-center w-9 h-9 rounded-xl ${isActive ? 'bg-[#14532d] text-white' : 'bg-slate-100 text-slate-500'} font-bold text-sm shrink-0">${info.n}</span>
                    <div class="min-w-0">
                        <h3 class="text-sm font-bold text-slate-900 truncate">${esc(info.label)}</h3>
                        <p class="text-[11px] text-slate-400">${esc(detail)}</p>
                    </div>
                </div>
                <span class="badge ${st.badge} shrink-0"><i data-lucide="${st.icon}" class="w-3 h-3"></i> ${esc(st.label)}</span>
            </div>
            ${pipelineHtml(stage.status)}
            <ul class="mt-4 divide-y divide-slate-100 border-y border-slate-100">${milestonesHtml}</ul>
            <div class="mt-4 flex items-center justify-between gap-2 text-[11px]">
                <span class="flex items-center gap-1.5 text-slate-500 min-w-0">
                    <i data-lucide="${owner.icon}" class="w-3.5 h-3.5 shrink-0"></i>
                    <span class="truncate">Lo tiene: <strong class="text-slate-700">${esc(owner.label)}</strong></span>
                </span>
                ${stage.deadline && stage.deadline.label
                    ? `<span class="badge ${stage.deadline.color === 'VENCIDO' ? 'badge-danger' : 'badge-neutral'} shrink-0">${esc(stage.deadline.label)}</span>`
                    : ''}
            </div>
        </article>`;
    }

    function timelineHtml(events) {
        const evts = (Array.isArray(events) ? events : []).slice(0, 8);
        if (!evts.length) {
            return '<p class="text-xs text-slate-400 text-center py-4">Aún no hay movimientos registrados.</p>';
        }
        return '<ul class="stack-sm">' + evts.map(e => `
            <li class="flex gap-3">
                <span class="shrink-0 mt-1"><span class="flex w-4 h-4 rounded-full bg-[#15803d] items-center justify-center"><span class="w-1.5 h-1.5 rounded-full bg-white"></span></span></span>
                <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold text-slate-800">${esc(e.description)}</p>
                    <p class="text-[10px] text-slate-400">${esc(e.created_at || '')} ${e.actor_role ? '· ' + esc(e.actor_role) : ''}</p>
                </div>
            </li>`).join('') + '</ul>';
    }

    async function render() {
        const root = document.getElementById(ROOT_ID);
        if (!root) return;
        root.innerHTML = '<div class="card card-pad text-center text-xs text-slate-400 py-6"><span class="spinner"></span> Cargando seguimiento por etapa…</div>';

        const flow = await api.get('/stages/my/flow');
        if (!flow || flow.error || !Array.isArray(flow.stages)) {
            root.innerHTML = '<div class="card card-pad text-center text-xs text-slate-500 py-6">No se pudo cargar el seguimiento de etapas.</div>';
            return;
        }

        let juryCount = 0;
        try {
            const juries = await api.get(`/juries/thesis/${flow.thesis.id}`);
            if (Array.isArray(juries)) juryCount = juries.length;
        } catch (_e) { /* el seguimiento funciona sin el conteo */ }

        const activeCode = flow.current_stage ? flow.current_stage.code : null;
        root.innerHTML = `
        <section class="card card-pad space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div class="section-title">
                    <i data-lucide="route" class="w-4 h-4 text-slate-500"></i>
                    Seguimiento por etapa
                </div>
                <span class="badge badge-primary">Progreso general: ${esc(flow.progress_percent || 0)}%</span>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
                ${(flow.stages || []).map((s, i) => stageCard(s, i + 1, juryCount, activeCode)).join('')}
            </div>
            <div class="border-t border-slate-100 pt-4">
                <p class="section-title mb-3"><i data-lucide="history" class="w-4 h-4 text-slate-500"></i> Últimos movimientos</p>
                ${timelineHtml(flow.events)}
            </div>
        </section>`;

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.SeguimientoEtapas = { render };
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById(ROOT_ID)) render();
    });
})(window);
