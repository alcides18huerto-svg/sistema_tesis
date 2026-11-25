/**
 * etapa-tabs.js — Navegación por pestañas de las etapas del Tesista.
 * ---------------------------------------------------------------------------
 * Reordena los cards que ya existen en cada página sin renombrar ni envolver
 * sus IDs. Usa una clase propia (`.tab-oculto`) en lugar del atributo `hidden`,
 * porque los renderers de cada etapa ya usan `hidden` como estado de negocio.
 */
(function (window) {
    'use strict';

    function mount(navId, panels) {
        const nav = document.getElementById(navId);
        if (!nav) return null;

        // Los reload() vuelven a llamar a mount: reutilizamos la instancia y
        // solo refrescamos visibilidad, sin duplicar listeners.
        if (nav._etapaTabs) {
            nav._etapaTabs.setPanels(panels);
            nav._etapaTabs.apply();
            return nav._etapaTabs;
        }

        const buttons = Array.from(nav.querySelectorAll('[data-tab]'));
        if (!buttons.length) return null;

        let active = nav.dataset.active || buttons[0].dataset.tab;

        function apply() {
            nav.dataset.active = active;
            buttons.forEach(btn => {
                const on = btn.dataset.tab === active;
                btn.classList.toggle('is-active', on);
                btn.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            Object.keys(panels).forEach(key => {
                (panels[key] || []).forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.classList.toggle('tab-oculto', key !== active);
                });
            });
        }

        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                active = btn.dataset.tab;
                apply();
                if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
            });
        });

        const instance = {
            apply,
            setPanels(next) { panels = next || panels; },
            setActive(key) { if (Object.prototype.hasOwnProperty.call(panels, key)) { active = key; apply(); } },
            get active() { return active; }
        };
        nav._etapaTabs = instance;
        apply();
        return instance;
    }

    window.EtapaTabs = { mount };
})(window);
