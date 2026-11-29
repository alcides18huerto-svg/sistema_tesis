/**
 * academico.js — Identificación de la línea académica (FASE 1).
 * Fuente provisional: prompt maestro confirmado por la Decana.
 * Las etiquetas vienen del backend en `thesis.academic_line`,
 * `thesis.subprocesses` y `thesis.result_label`.
 */
(function (window) {
    'use strict';

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    // Orden de los 6 subprocesos: el jurado evalúa en los pares (2, 4, 5);
    // el tesista trabaja en las asesorías (1, 3, 5).
    function orderOf(stageCode, forEvaluation) {
        const map = forEvaluation
            ? { PROYECTO: 2, BORRADOR: 4, SUSTENTACION: 5 }
            : { PROYECTO: 1, BORRADOR: 3, SUSTENTACION: 5 };
        return map[stageCode] || (forEvaluation ? 2 : 1);
    }

    window.Academico = {
        badgeHtml(thesis, stageCode, forEvaluation) {
            const t = thesis || {};
            const line = t.academic_line || 'M2.1';
            const label = t.academic_line_label || (line === 'M2.2' ? 'Segunda Especialidad' : 'Maestría / Doctorado');
            const subs = Array.isArray(t.subprocesses) ? t.subprocesses : [];
            const actual = subs.find(s => s.order === (stageCode
                ? orderOf(stageCode, forEvaluation)
                : (forEvaluation ? 2 : 1)));
            const code = actual ? actual.code : line + '.5';
            const name = actual ? actual.label : '';
            return `<span class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800"
                        title="${esc(name)}">
                        <i data-lucide="graduation-cap" class="w-3 h-3"></i>
                        ${esc(line)} · ${esc(label)}
                        <span class="badge badge-neutral" style="font-size:9px">${esc(code)}</span>
                    </span>`;
        },

        mount(containerId, thesis, stageCode, forEvaluation) {
            const root = document.getElementById(containerId);
            if (!root) return;
            root.innerHTML = this.badgeHtml(thesis, stageCode, forEvaluation);
            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        },

        resultLabel(thesis) {
            const t = thesis || {};
            return t.result_label || t.award_label || '';
        }
    };
})(window);
