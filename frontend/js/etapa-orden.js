/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * etapa-orden.js — Orden secuencial de las pestañas del tesista.
 * ---------------------------------------------------------------------------
 * Deja cada etapa así, sin duplicados:
 *   Cabecera → Aviso de continuidad → Pestañas →
 *   [Documentos: subida, datos, checklist, presentados, mensajes]
 *   [Seguimiento: un solo panel] → [Subsanación/Jurado] → [Resultado]
 * Solo reordena nodos existentes: no elimina nada ni cambia IDs.
 */
(function (window) {
    'use strict';

    const LAYOUTS = {
        e1: ['e1ActionPanel', 'e1Meta', 'e1ChecklistSection', 'e1DocsSection',
             'etapaMessages', 'seguimientoEtapas', 'e1ObsSection', 'e1ResSection'],
        e2: ['e2ActionPanel', 'e2Meta', 'e2ChecklistSection', 'e2DocsSection',
             'etapaMessages', 'seguimientoEtapas', 'e2ObsSection', 'e2DictamenSection'],
        e3: ['e3ActionPanel', 'e3Meta', 'e3ChecklistSection', 'e3DocsSection',
             'etapaMessages', 'seguimientoEtapas', 'e3JuradoSection',
             'e3ProgramacionSection', 'e3CalificacionSection'],
    };

    function ordenar(prefix) {
        const container = document.querySelector('main .max-w-7xl');
        const nav = document.getElementById(prefix + 'Tabs');
        const ids = LAYOUTS[prefix];
        if (!container || !nav || !ids) return;

        // El aviso de continuidad va antes de las pestañas (contexto importante).
        const continuidad = document.getElementById(prefix + 'Continuidad');
        if (continuidad && continuidad.parentNode === container) {
            container.insertBefore(continuidad, nav);
        }

        // Los bloques de contenido se colocan después del nav en orden secuencial.
        let ref = nav;
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el && el.parentNode) {
                el.parentNode.insertBefore(el, ref.nextSibling);
                ref = el;
            }
        });

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.EtapaOrden = { ordenar };

    document.addEventListener('DOMContentLoaded', () => {
        const prefix = ['e1', 'e2', 'e3'].find(p => document.getElementById(p + 'Tabs'));
        if (prefix) ordenar(prefix);
    });
})(window);
