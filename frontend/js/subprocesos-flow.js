/**
 * subprocesos-flow.js — Flujo visual de los 6 subprocesos SGC (FASE 2).
 * Los estados vienen del backend (/api/theses/{id}/subprocess-flow), nunca
 * de botones o clases CSS. Solo lectura: no habilita nada por sí mismo.
 */
(function (window) {
    'use strict';

    const ESTADOS = {
        completado:  { icon: 'check-circle-2', cls: 'bg-emerald-600 text-white border-emerald-600', label: 'Completado' },
        en_tramite:  { icon: 'loader',          cls: 'bg-blue-50 text-blue-700 border-blue-200', label: 'En trámite' },
        habilitado:  { icon: 'unlock',          cls: 'bg-emerald-50 text-emerald-700 border-emerald-300', label: 'Habilitado' },
        pendiente:   { icon: 'circle',          cls: 'bg-slate-50 text-slate-500 border-slate-200', label: 'Pendiente' },
        observado:   { icon: 'alert-circle',    cls: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Observado' },
        subsanacion: { icon: 'edit-3',          cls: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Subsanación' },
        bloqueado:   { icon: 'lock',            cls: 'bg-slate-100 text-slate-400 border-slate-200', label: 'Bloqueado' },
    };

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    window.SubprocesosFlow = {
        async load(thesisId) {
            const root = document.getElementById('subprocesosFlow');
            if (!root || !thesisId) return;
            root.innerHTML = '<div class="card card-pad text-center text-xs text-slate-400 py-6"><span class="spinner"></span> Cargando flujo…</div>';

            const data = await api.get(`/theses/${thesisId}/subprocess-flow`);
            if (!data || data.error || !Array.isArray(data.subprocesses)) {
                root.innerHTML = '<div class="card card-pad text-center text-slate-500 py-6">No se pudo cargar el flujo de subprocesos.</div>';
                return;
            }

            // Orden estricto 1..6; el backend ya los entrega ordenados, pero
            // se refuerza aquí para que la UI nunca muestre otro orden.
            const items = data.subprocesses.slice().sort((a, b) => a.order - b.order).map(s => {
                const e = ESTADOS[s.status] || ESTADOS.pendiente;
                return `<div class="card p-4 border ${e.cls} flex flex-col gap-2 min-w-0">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[10px] font-black tracking-wide">${esc(s.code)}</span>
                        <i data-lucide="${e.icon}" class="w-4 h-4 shrink-0"></i>
                    </div>
                    <p class="text-xs font-bold leading-tight">${esc(s.label)}</p>
                    <p class="text-[10px] opacity-80">${esc(e.label)}</p>
                    <p class="text-[10px] opacity-70 leading-snug" title="${esc(s.detail)}">${esc(s.detail)}</p>
                    <div class="mt-auto flex flex-wrap gap-1">
                        <span class="badge badge-neutral" style="font-size:9px">${esc(s.stage_tab || s.stage || '')}</span>
                        ${s.completed_at ? `<span class="badge badge-success" style="font-size:9px">${esc(s.completed_at)}</span>` : ''}
                    </div>
                </div>`;
            }).join('');

            root.innerHTML = `
            <section class="card card-pad space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="section-title">
                        <i data-lucide="route" class="w-4 h-4 text-slate-500"></i>
                        Seis subprocesos SGC
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="badge badge-primary">${esc(data.academic_line)} · ${esc(data.academic_line_label)}</span>
                        <span class="text-xs font-bold text-slate-600">${esc(data.progress_percent)}%</span>
                    </div>
                </div>
                <p class="text-[11px] text-slate-500">Resultado final: <strong>${esc(data.result_label || data.award_label || '')}</strong></p>

                <!-- Ruta secuencial 1 → 6 (solo lectura) -->
                <div class="flex flex-wrap items-center gap-1 rounded-lg bg-slate-50 border border-slate-200 p-2">
                    ${data.subprocesses.slice().sort((a, b) => a.order - b.order).map((s, i) => `
                        ${i > 0 ? '<i data-lucide="chevron-right" class="w-3 h-3 text-slate-300 shrink-0"></i>' : ''}
                        <span class="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0
                            ${s.order === data.current_order ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 border border-slate-200'}">
                            <span class="flex items-center justify-center w-4 h-4 rounded-full ${s.order === data.current_order ? 'bg-white/20' : 'bg-slate-100'} text-[9px]">${s.order}</span>
                            ${esc(s.code.replace(/^M\d\.\d\.5\./, ''))}
                        </span>`).join('')}
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">${items}</div>
            </section>`;

            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        },

        mountFromPage() {
            const sel = document.getElementById('thesisSelect');
            const id = (sel && sel.value) || new URLSearchParams(window.location.search).get('id');
            if (id) this.load(id);
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('subprocesosFlow')) window.SubprocesosFlow.mountFromPage();
    });
})(window);
