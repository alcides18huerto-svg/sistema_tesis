/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * jurado-ruta.js — Ruta visual compacta del módulo del Jurado.
 * 1 Bandeja → 2 Documento → 3 Dictamen. El paso actual queda resaltado.
 * Los enlaces que necesitan id lo toman de la URL actual; si no hay id,
 * vuelven a la bandeja para elegir una tesis.
 */
(function (window) {
    'use strict';

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function render() {
        const root = document.getElementById('juradoRuta');
        if (!root) return;
        const actual = root.dataset.ruta || 'bandeja';
        const params = new URLSearchParams(window.location.search);
        const id = params.get('id');
        const stage = params.get('stage') || 'PROYECTO';
        const withId = (file) => id
            ? `${file}?id=${encodeURIComponent(id)}${file.indexOf('evaluacion') !== -1 ? '&stage=' + encodeURIComponent(stage) : ''}`
            : 'listado.php';

        const pasos = [
            ['bandeja', 'listado.php', 'inbox', 'Bandeja'],
            ['documento', withId('detalle.php'), 'file-text', 'Documento'],
            ['dictamen', withId('evaluacion.php'), 'clipboard-check', 'Dictamen'],
        ];
        const idx = pasos.findIndex(p => p[0] === actual);

        root.innerHTML = `
        <nav class="card p-3" aria-label="Ruta del jurado">
            <div class="flex flex-wrap items-center gap-1 sm:gap-2">
                ${pasos.map((p, i) => `
                    ${i > 0 ? '<i data-lucide="chevron-right" class="w-3 h-3 text-slate-300 shrink-0"></i>' : ''}
                    <a href="${p[1]}" class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0
                       ${i === idx ? 'bg-emerald-600 text-white' : i < idx ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}"
                       ${i === idx ? 'aria-current="step"' : ''}>
                        <span class="flex items-center justify-center w-5 h-5 rounded-full ${i === idx ? 'bg-white/20' : 'bg-white border border-slate-200'} text-[10px]">${i + 1}</span>
                        <i data-lucide="${p[2]}" class="w-3.5 h-3.5"></i>
                        <span>${esc(p[3])}</span>
                    </a>`).join('')}
            </div>
        </nav>`;

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.JuradoRuta = { render };
    document.addEventListener('DOMContentLoaded', render);
})(window);
