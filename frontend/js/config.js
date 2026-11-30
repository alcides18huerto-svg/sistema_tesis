/**
 * Configuración/base paths compartida del frontend.
 * Debe cargarse antes de api.js, auth.js y session.js.
 */
(function () {
    'use strict';

    function normalizeBase(base) {
        if (!base) return '/frontend/';
        return base.endsWith('/') ? base : base + '/';
    }

    function detectFrontendBase() {
        if (window.APP_FRONTEND_BASE) return normalizeBase(window.APP_FRONTEND_BASE);

        const marker = '/frontend/';
        const path = window.location.pathname || '/';
        const idx = path.toLowerCase().indexOf(marker);
        if (idx !== -1) {
            return normalizeBase(path.substring(0, idx + marker.length));
        }

        // Fallback para páginas servidas fuera de /frontend/.
        return normalizeBase('../');
    }

    const frontendBase = detectFrontendBase();
    const apiProxyUrl = window.API_PROXY_URL || (frontendBase + 'proxy.php');
    const apiTokenUrl = window.API_TOKEN_URL || (frontendBase + 'api_token.php');
    const loginUrl = window.APP_LOGIN_URL || (frontendBase + 'index.php');
    const logoutUrl = window.APP_LOGOUT_URL || (frontendBase + 'logout.php');

    window.APP_CONFIG = Object.assign({}, window.APP_CONFIG || {}, {
        frontendBase,
        apiProxyUrl,
        apiTokenUrl,
        loginUrl,
        logoutUrl,
    });

    window.submitLogout = window.submitLogout || function (url) {
        const token = document.querySelector('meta[name="csrf-token"]')?.content || '';
        const form = document.createElement('form');
        form.method = 'post';
        form.action = url || logoutUrl;
        const field = document.createElement('input');
        field.type = 'hidden';
        field.name = 'csrf_token';
        field.value = token;
        form.appendChild(field);
        document.body.appendChild(form);
        form.submit();
    };

    window.frontendBase = window.frontendBase || function () { return window.APP_CONFIG.frontendBase; };
    window.appUrl = window.appUrl || function (path) {
        const clean = String(path || '').replace(/^\/+/, '');
        return window.APP_CONFIG.frontendBase + clean;
    };
    window.getApiEndpointUrl = window.getApiEndpointUrl || function (endpoint) {
        const raw = String(endpoint || '');
        if (/^https?:\/\//i.test(raw)) return raw;

        let cleanEndpoint = raw.startsWith('/') ? raw : `/${raw}`;

        // proxy.php solo admite rutas bajo /api/*: se normaliza el prefijo.
        if (cleanEndpoint !== '/api' && !cleanEndpoint.startsWith('/api/')) {
            cleanEndpoint = '/api' + cleanEndpoint;
        }

        return `${window.APP_CONFIG.apiProxyUrl}?path=${encodeURIComponent(cleanEndpoint)}`;
    };

    // Compatibilidad con código existente.
    window.API_PROXY_URL = window.API_PROXY_URL || window.APP_CONFIG.apiProxyUrl;
    window.API_TOKEN_URL = window.API_TOKEN_URL || window.APP_CONFIG.apiTokenUrl;
})();
