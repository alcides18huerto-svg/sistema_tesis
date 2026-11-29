/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * guia-rapida.js — Desactivado.
 * Los paneles de "Cómo funciona / Guía rápida" se retiraron del sistema:
 * la orientación de los módulos se documenta en el manual de usuario.
 * Se conserva el objeto público para no romper las páginas que aún cargan el script.
 */
(function (window) {
    'use strict';

    function render() { /* intencionalmente vacío */ }

    window.GuiaRapida = { render };
})(window);
