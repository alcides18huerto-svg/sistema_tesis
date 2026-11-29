/* DEPRECADO (ADR-001): no se carga en ninguna vista. Navegación = includes/sidebar.php; orden = HTML. */
/**
 * orden-modulos.js — Flujo de navegación consistente en todos los módulos.
 * ---------------------------------------------------------------------------
 * Orden: lo importante (acción principal / flujo por etapas) primero,
 * después lo complementario (indicadores, tablas, auditoría, modales).
 * Solo reordena nodos existentes: no cambia clases, estilos ni colores.
 */
(function (window) {
    'use strict';

    const REGLAS = [
        {
            nombre: 'jurado-listado',
            detectar: '#kpiTotal',
            orden: ['.page-hero', '#juradoRuta', 'section.card-flush', '.grid']
        },
        {
            nombre: 'secretaria-dashboard',
            detectar: '#kpiTotalExpedientes',
            orden: ['.page-hero', '#rutaSecretaria', '.grid-aside', '.grid']
        },
        {
            nombre: 'admin-dashboard',
            detectar: '#totalUsersCount',
            orden: ['.page-hero', '.grid.grid-2', '.grid.grid-3', 'section.card-flush']
        },
        {
            nombre: 'admin-supervision',
            detectar: '#supTotal',
            orden: ['.page-hero', 'section.card-flush', '.grid.grid-3']
        }
    ];

    function contenedor() {
        return document.querySelector('main .max-w-7xl')
            || document.querySelector('main .space-y-6')
            || document.querySelector('.content-wrapper')
            || document.querySelector('main');
    }

    function aplicar() {
        const root = contenedor();
        if (!root) return;

        const regla = REGLAS.find(r => document.querySelector(r.detectar));
        if (!regla) return;

        const hijos = Array.from(root.children);
        const ordenados = hijos.map((el, i) => {
            let prioridad = regla.orden.findIndex(sel => {
                try { return el.matches(sel); } catch (_) { return false; }
            });
            if (prioridad === -1) prioridad = regla.orden.length;
            return { el, i, prioridad };
        });

        ordenados.sort((a, b) => a.prioridad - b.prioridad || a.i - b.i);
        ordenados.forEach(({ el }, idx) => {
            if (root.children[idx] !== el) {
                root.insertBefore(el, root.children[idx] || null);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => window.setTimeout(aplicar, 0));
})(window);
