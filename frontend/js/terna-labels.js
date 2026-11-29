/**
 * terna-labels.js — Nombres y conformación del Jurado de Posgrado UNHEVAL (SGC M2.1 y M2.2).
 * Estructura oficial (SGC M2.1 y M2.2):
 * - 3 titulares: PRESIDENTE, SECRETARIO, VOCAL (quorum 3/3).
 * - 1 AUXILIAR y 1 AUDITOR como complementos.
 * - ACCESITARIO: figura legal de sustitución por resolución (no suma).
 */
(function (window) {
    'use strict';

    const ORDER = ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'AUXILIAR', 'AUDITOR', 'ACCESITARIO'];
    const LABELS = {
        PRESIDENTE: { label: 'Presidente', short: 'Pres.', kind: 'titular' },
        SECRETARIO: { label: 'Secretario', short: 'Sec.', kind: 'titular' },
        VOCAL: { label: 'Vocal', short: 'Vocal', kind: 'titular' },
        AUXILIAR: { label: 'Docente auxiliar', short: 'Aux.', kind: 'complemento' },
        AUDITOR: { label: 'Docente auditor', short: 'Aud.', kind: 'complemento' },
        ACCESITARIO: { label: 'Accesitario (sustitución)', short: 'Acc.', kind: 'legal' },
        // Compatibilidad con registros heredados
        ASESOR: { label: 'Asesor', short: 'Asesor', kind: 'asesor' },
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
            const meta = LABELS[role] || { label: role, short: role, kind: 'neutral' };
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
        items,
        compactHtml(juries) {
            const data = items(juries);
            const badges = data.filter(d => d.assigned).map(d => {
                const tone = d.kind === 'titular' ? 'badge-primary' : 'badge-neutral';
                return `<span class="badge ${tone}" title="${esc(d.label)}: ${esc(d.name)}" style="font-size:10px">
                    ${esc(d.short)}: ${esc(d.name.split(' ')[0] || d.name)}
                </span>`;
            }).join(' ');
            return badges || '<span class="text-muted" style="font-size:11px">Pendiente</span>';
        }
    };
})(window);
