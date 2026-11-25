/**
 * terna-labels.js — Nombres de la terna para la interfaz.
 * Solo cambia las etiquetas visibles: los roles reales en BD y las reglas de
 * evaluación siguen siendo los mismos (PRESIDENTE, SECRETARIO, VOCAL, ASESOR,
 * AUDITOR). La terna se asigna una sola vez por tesista y rige las 3 etapas.
 */
(function (window) {
    'use strict';

    const ORDER = ['ASESOR', 'PRESIDENTE', 'VOCAL', 'SECRETARIO', 'AUDITOR'];
    const LABELS = {
        ASESOR: { label: 'Asesor', short: 'Asesor', kind: 'importante' },
        PRESIDENTE: { label: 'Presidente', short: 'Pres.', kind: 'importante' },
        VOCAL: { label: 'Vocal', short: 'Vocal', kind: 'importante' },
        SECRETARIO: { label: 'Accesitario 1', short: 'Acc. 1', kind: 'opcional' },
        AUDITOR: { label: 'Accesitario 2', short: 'Acc. 2', kind: 'opcional' },
    };

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function nameOf(jury) {
        const t = jury && jury.teacher;
        if (t) {
            const full = ((t.first_name || '') + ' ' + (t.last_name || '')).trim();
            if (full) return full;
        }
        return jury && (jury.teacher_name || jury.jury_name) || 'Sin asignar';
    }

    function items(juries) {
        const list = Array.isArray(juries) ? juries : [];
        return ORDER.map(role => {
            const found = list.find(j => String(j.role || '').toUpperCase() === role);
            const meta = LABELS[role];
            return {
                role,
                label: meta.label,
                short: meta.short,
                kind: meta.kind,
                name: found ? nameOf(found) : '—',
                assigned: !!found,
            };
        });
    }

    window.TernaLabels = {
        ORDER,
        LABELS,
        items,

        /** Lista compacta para celdas de tabla (5 nombres con etiqueta corta). */
        compactHtml(juries) {
            const rows = items(juries);
            return '<div class="space-y-0.5">' + rows.map(r => `
                <div class="flex items-center gap-1.5 ${r.assigned ? '' : 'opacity-50'}" title="${esc(r.label + ': ' + r.name)}">
                    <span class="badge ${r.kind === 'importante' ? 'badge-primary' : 'badge-neutral'}"
                          style="min-width:3.1rem;justify-content:center;font-size:9px">${esc(r.short)}</span>
                    <span class="truncate" style="max-width:7.5rem;font-size:10px">${esc(r.name)}</span>
                </div>`).join('') + '</div>';
        }
    };
})(window);
