/**
 * checklist.js — Renderiza el checklist de documentos requeridos por etapa.
 * Espera `stage.checklist` devuelto por /stages/my/flow (backend).
 */
(function (window) {
    'use strict';
    const esc = (v) => (window.UI && window.UI.escapeHTML ? window.UI.escapeHTML(v ?? '') : String(v ?? ''));

    function render(listId, countId, stage) {
        const list = document.getElementById(listId);
        const counter = countId ? document.getElementById(countId) : null;
        if (!list) return;
        const cl = stage && stage.checklist;
        const items = cl && Array.isArray(cl.items) ? cl.items : [];
        if (!items.length) {
            list.innerHTML = '<li class="text-xs text-slate-400 text-center py-2">Sin requisitos configurados.</li>';
            if (counter) counter.textContent = '';
            return;
        }
        const done = items.filter(i => i.uploaded).length;
        const required = items.filter(i => !i.optional).length;
        const requiredDone = items.filter(i => !i.optional && i.uploaded).length;
        if (counter) counter.textContent = `${done}/${items.length} adjuntos · ${requiredDone}/${required} obligatorios`;
        list.innerHTML = items.map(i => `
        <li class="list-item">
            <div class="flex items-center gap-3 min-w-0">
                <span class="shrink-0 flex w-5 h-5 rounded-full items-center justify-center ${i.uploaded ? 'bg-emerald-100' : (i.optional ? 'bg-slate-100' : 'bg-amber-100')}">
                    <i data-lucide="${i.uploaded ? 'check' : (i.optional ? 'minus' : 'alert-circle')}" class="w-3 h-3 ${i.uploaded ? 'text-emerald-600' : (i.optional ? 'text-slate-400' : 'text-amber-600')}"></i>
                </span>
                <div class="min-w-0">
                    <p class="text-xs font-semibold ${i.uploaded ? 'text-slate-700' : 'text-slate-600'}">${esc(i.label)}${i.optional ? ' <span class="text-[10px] font-normal text-slate-400">(opcional)</span>' : ''}</p>
                    <span class="text-[10px] text-slate-400">${i.uploaded ? 'Subido' : 'Pendiente'} · ${esc(i.type)}</span>
                </div>
            </div>
        </li>`).join('');
        if (window.UI && window.UI.refreshIcons) window.UI.refreshIcons();
    }

    window.StageChecklist = { render };
})(window);
