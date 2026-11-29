/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * secretaria-resumen.js — Vista resumida y pulida de las páginas de Secretaría.
 * - Expedientes: la tabla es lo esencial; la mensajería se abre con un botón.
 * - Flujo de Etapas: el control por etapa es lo esencial; el flujo individual
 *   se abre con un botón.
 */
(function (window) {
    'use strict';

    function makeButton(label, icon, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-outline btn-sm';
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = `<i data-lucide="${icon}" class="w-3.5 h-3.5"></i><span>${label}</span>`;
        btn.addEventListener('click', () => onClick(btn));
        return btn;
    }

    function addToolbar(container, buttons) {
        const bar = document.createElement('div');
        bar.className = 'flex flex-wrap items-center justify-between gap-2 mb-3';
        bar.innerHTML = '<span class="text-[11px] text-slate-400">Vista resumida · acciones principales primero</span>';
        const group = document.createElement('div');
        group.className = 'row gap-2 row-wrap';
        buttons.forEach(b => group.appendChild(b));
        bar.appendChild(group);
        const hero = container.querySelector('.page-hero');
        if (hero && hero.nextSibling) container.insertBefore(bar, hero.nextSibling);
        else container.insertBefore(bar, container.firstChild);
    }

    function toggle(targets, btn, labels, icons) {
        const hidden = targets.every(t => t.classList.contains('resumen-oculto'));
        targets.forEach(t => t.classList.toggle('resumen-oculto', !hidden));
        btn.setAttribute('aria-expanded', hidden ? 'true' : 'false');
        btn.querySelector('span').textContent = hidden ? labels[1] : labels[0];
        btn.querySelector('i').setAttribute('data-lucide', hidden ? icons[1] : icons[0]);
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    function initExpedientes(container) {
        const msg = document.getElementById('mensajeriaRoot');
        if (!msg) return;
        msg.classList.add('resumen-oculto');
        const btn = makeButton('Ver mensajería', 'message-square', b =>
            toggle([msg], b, ['Ver mensajería', 'Ocultar mensajería'], ['message-square', 'message-square-off']));
        addToolbar(container, [btn]);
    }

    function initFlujo(container) {
        const sel = document.getElementById('thesisSelect');
        const root = document.getElementById('stageFlowRoot');
        if (!sel || !root) return;
        const section = sel.closest('section') || sel.parentElement;
        const targets = [section, root];
        targets.forEach(t => t && t.classList.add('resumen-oculto'));
        const btn = makeButton('Ver flujo individual', 'git-branch', b =>
            toggle(targets, b, ['Ver flujo individual', 'Ocultar flujo individual'], ['git-branch', 'eye-off']));
        addToolbar(container, [btn]);
    }

    function init() {
        const main = document.querySelector('main');
        if (!main) return;
        const container = main.querySelector('.max-w-7xl') || main;
        if (document.getElementById('expedientesList')) initExpedientes(container);
        if (document.getElementById('controlEtapasSecretaria')) initFlujo(container);
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.SecretariaResumen = { init };
    document.addEventListener('DOMContentLoaded', init);
})(window);
