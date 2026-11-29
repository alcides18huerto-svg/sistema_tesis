/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * secciones-plegables.js — Vista resumida de las etapas del tesista.
 * ---------------------------------------------------------------------------
 * Por defecto solo se muestra lo indispensable:
 *   - cabecera de progreso (stepper de 3 etapas),
 *   - panel de documentos a subir / enviar a revisión,
 *   - aviso de continuidad (si aplica),
 *   - observaciones (si existen).
 * El resto de secciones se ocultan y se pueden abrir con un único botón
 * «Ver detalles completos», sin perder ninguna funcionalidad.
 */
(function (window) {
    'use strict';

    const ACTION_IDS = ['e1ActionPanel', 'e2ActionPanel', 'e3ActionPanel'];
    const OBS_RE = /ObsSection$/;
    const CONT_RE = /Continuidad$/;
    const RESULT_RE = /(ResSection|DictamenSection|ProgramacionSection|CalificacionSection|JuradoSection)$/;

    function init() {
        // Las etapas del tesista usan su propia barra de pestañas;la vista
        // resumida competiría con ella y ocultaría secciones esperadas.
        if (document.querySelector('.tabs-nav')) return;
        const main = document.querySelector('main');
        if (!main) return;
        const container = main.querySelector('.max-w-7xl') || main;
        const cards = Array.from(container.children).filter(el =>
            el.classList && (el.classList.contains('card') || el.classList.contains('card-pad'))
        );
        if (!cards.length) return;

        // Barra de control de vista (una sola para toda la página).
        const toolbar = document.createElement('div');
        toolbar.className = 'flex items-center justify-between gap-2 mb-2';
        toolbar.innerHTML = `
            <span class="text-[11px] text-slate-400">Vista resumida · solo lo esencial</span>
            <button type="button" id="btnVistaCompleta" class="btn btn-outline btn-sm"
                    aria-expanded="false">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                <span>Ver detalles completos</span>
            </button>`;
        container.insertBefore(toolbar, cards[0]);

        cards.forEach(card => {
            const isAction = card.id && ACTION_IDS.indexOf(card.id) !== -1;
            const isObs = card.id && OBS_RE.test(card.id);
            const isContinuidad = card.id && CONT_RE.test(card.id);
            const isResult = card.id && RESULT_RE.test(card.id);
            const visible = !card.classList.contains('hidden');

            if (isAction || ((isObs || isContinuidad || isResult) && visible)) return;
            card.classList.add('resumen-oculto');
        });

        const button = document.getElementById('btnVistaCompleta');
        button.addEventListener('click', () => {
            const showingAll = container.querySelectorAll('.resumen-oculto').length === 0;
            if (showingAll) {
                // Volver a ocultar todo excepto lo esencial.
                cards.forEach(card => {
                    const isAction = card.id && ACTION_IDS.indexOf(card.id) !== -1;
                    const isDynamic = card.id && (OBS_RE.test(card.id) || CONT_RE.test(card.id) || RESULT_RE.test(card.id));
                    if (!isAction && !(isDynamic && !card.classList.contains('hidden'))) {
                        card.classList.add('resumen-oculto');
                    }
                });
                button.setAttribute('aria-expanded', 'false');
                button.querySelector('span').textContent = 'Ver detalles completos';
                button.querySelector('i').setAttribute('data-lucide', 'eye');
            } else {
                container.querySelectorAll('.resumen-oculto').forEach(el => el.classList.remove('resumen-oculto'));
                button.setAttribute('aria-expanded', 'true');
                button.querySelector('span').textContent = 'Volver a vista resumida';
                button.querySelector('i').setAttribute('data-lucide', 'eye-off');
            }
            if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
        });

        // Si aparecen observaciones/resultados después, se muestran automáticamente.
        cards.filter(c => c.id && (OBS_RE.test(c.id) || RESULT_RE.test(c.id))).forEach(card => {
            const observer = new MutationObserver(() => {
                if (!card.classList.contains('hidden')) card.classList.remove('resumen-oculto');
            });
            observer.observe(card, { attributes: true, attributeFilter: ['class'] });
        });

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.SeccionesPlegables = { init };
    document.addEventListener('DOMContentLoaded', init);
})(window);
