/**
 * terna-labels.js — Etiquetas de la terna de Posgrado UNHEVAL.
 *
 * Estructura vigente:
 * - Presidente, Secretario y Vocal: tres titulares con voto.
 * - Accesitario 1 y Accesitario 2: reservas sin acceso hasta activación
 *   formal de Secretaría.
 */
(function (window) {
    'use strict';

    const ORDER = ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO_1', 'ACCESITARIO_2'];
    const LABELS = {
        PRESIDENTE: { label: 'Presidente', short: 'Pres.', kind: 'titular' },
        SECRETARIO: { label: 'Secretario', short: 'Sec.', kind: 'titular' },
        VOCAL: { label: 'Vocal', short: 'Vocal', kind: 'titular' },
        ACCESITARIO_1: { label: 'Accesitario 1', short: 'Acc. 1', kind: 'reserva' },
        ACCESITARIO_2: { label: 'Accesitario 2', short: 'Acc. 2', kind: 'reserva' },
        // Compatibilidad para expedientes históricos.
        AUXILIAR: { label: 'Rol legado: auxiliar', short: 'Aux.', kind: 'legado' },
        AUDITOR: { label: 'Rol legado: auditor', short: 'Aud.', kind: 'legado' },
        ASESOR: { label: 'Asesor', short: 'Asesor', kind: 'asesor' },
    };

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function nameOf(jury) {
        const teacher = jury && jury.teacher;
        if (teacher) {
            const full = ((teacher.first_name || '') + ' ' + (teacher.last_name || '')).trim();
            if (full) return full;
        }
        return jury && (jury.teacher_name || jury.jury_name) || 'Sin asignar';
    }

    function roleKey(jury) {
        const role = String((jury && jury.role) || '').trim().toUpperCase();
        if (role === 'ACCESITARIO') {
            const slot = Number(jury.reserve_slot);
            return slot === 2 ? 'ACCESITARIO_2' : 'ACCESITARIO_1';
        }
        return role;
    }

    function labelOf(juryOrRole) {
        const jury = typeof juryOrRole === 'object' ? juryOrRole : null;
        const key = jury ? roleKey(jury) : String(juryOrRole || '').trim().toUpperCase();
        const base = (LABELS[key] || { label: key || 'Jurado' }).label;
        const substituted = jury && String(jury.substituted_role || '').trim().toUpperCase();
        if (substituted && ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].includes(substituted)) {
            return `${base} · activo como ${substituted.toLowerCase()}`;
        }
        return base;
    }

    function items(juries) {
        const list = Array.isArray(juries) ? juries : [];
        return ORDER.map(role => {
            const found = list.find(jury => roleKey(jury) === role);
            const meta = LABELS[role] || { label: role, short: role, kind: 'neutral' };
            return {
                role,
                label: found ? labelOf(found) : meta.label,
                short: meta.short,
                kind: meta.kind,
                name: found ? nameOf(found) : '—',
                assigned: !!found,
                jury: found || null,
            };
        });
    }

    window.TernaLabels = {
        LABELS,
        ORDER,
        labelOf,
        roleKey,
        items,
        compactHtml(juries) {
            const data = items(juries);
            const badges = data.filter(item => item.assigned).map(item => {
                const tone = item.kind === 'titular' ? 'badge-primary' : 'badge-neutral';
                return `<span class="badge ${tone}" title="${esc(item.label)}: ${esc(item.name)}" style="font-size:10px">
                    ${esc(item.short)}: ${esc(item.name.split(' ')[0] || item.name)}
                </span>`;
            }).join(' ');
            return badges || '<span class="text-muted" style="font-size:11px">Pendiente</span>';
        }
    };
})(window);
