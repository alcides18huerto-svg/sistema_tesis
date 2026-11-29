/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * secretaria-ruta.js — Ruta secuencial compacta del módulo de Secretaría.
 * Se inyecta en #rutaSecretaria según data-ruta. Es navegación, no texto extra.
 */
(function (window) {
    'use strict';

    const PASOS = [
        ['expedientes', 'expedientes.php', 'folder', 'Expedientes'],
        ['ver', 'ver-expediente.php', 'file-search', 'Verificar'],
        ['jurados', 'asignacion-jurado.php', 'scale', 'Jurados'],
        ['flujo', 'flujo-etapas.php', 'git-branch', 'Flujo'],
        ['agenda', 'agenda.php', 'calendar', 'Agenda'],
        ['dashboard', 'dashboard.php', 'layout-dashboard', 'Panel'],
    ];

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function render() {
        const root = document.getElementById('rutaSecretaria');
        if (!root) return;
        const actual = root.dataset.ruta || 'expedientes';
        const idx = PASOS.findIndex(p => p[0] === actual);

        root.innerHTML = `
        <nav class="card p-3" aria-label="Ruta de Secretaría">
            <div class="flex flex-wrap items-center gap-1 sm:gap-2">
                ${PASOS.map((p, i) => {
                    const on = i === idx;
                    const done = i < idx;
                    return `${i > 0 ? '<i data-lucide="chevron-right" class="w-3 h-3 text-slate-300 shrink-0"></i>' : ''}
                    <a href="${p[1]}" class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold shrink-0
                       ${on ? 'bg-emerald-600 text-white' : done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}"
                       ${on ? 'aria-current="step"' : ''}>
                        <span class="flex items-center justify-center w-5 h-5 rounded-full ${on ? 'bg-white/20' : 'bg-white border border-slate-200'} text-[10px]">${i + 1}</span>
                        <i data-lucide="${p[2]}" class="w-3.5 h-3.5"></i>
                        <span>${esc(p[3])}</span>
                    </a>`;
                }).join('')}
            </div>
        </nav>`;

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.SecretariaRuta = { render };
    document.addEventListener('DOMContentLoaded', render);
})(window);
