/**
 * auth.js — Autenticación y gestión de sesión (Frontend PHP + Flask JWT).
 * Depende de config.js (opcional, tiene fallback).
 */
(function () {
    'use strict';

    function getFrontendBase() {
        if (window.APP_CONFIG && window.APP_CONFIG.frontendBase) return window.APP_CONFIG.frontendBase;
        const marker = '/frontend/';
        const path = window.location.pathname || '/';
        const idx = path.toLowerCase().indexOf(marker);
        return idx !== -1 ? path.substring(0, idx + marker.length) : '../';
    }

    function frontendBase() { return getFrontendBase(); }

    function loginUrl() {
        return (window.APP_CONFIG && window.APP_CONFIG.loginUrl) || (getFrontendBase() + 'index.php');
    }

    function logoutUrl() {
        return (window.APP_CONFIG && window.APP_CONFIG.logoutUrl) || (getFrontendBase() + 'logout.php');
    }

    function getSession() {
        const meta = document.querySelector('meta[name="user-session"]');
        if (!meta) return null;
        try {
            // rawurlencode en PHP codifica los espacios como %20; se toleran
            // sesiones antiguas codificadas con urlencode ('+' = espacio).
            return JSON.parse(decodeURIComponent(
                (meta.getAttribute('content') || '').replace(/\+/g, ' ')
            ));
        } catch (e) {
            return null;
        }
    }

    function checkSession() {
        const session = getSession();
        if (!session) {
            window.location.href = loginUrl();
        }
        return session;
    }

    function logout() {
        if (typeof window.submitLogout === 'function') window.submitLogout(logoutUrl());
        else window.location.href = logoutUrl();
    }

    async function getToken() {
        if (typeof window.getApiToken === 'function') return window.getApiToken();
        return null;
    }

    window.getSession = getSession;
    window.checkSession = checkSession;
    window.logout = logout;
    window.frontendBase = frontendBase;
    window.loginUrl = loginUrl;
    window.getToken = getToken;

    document.addEventListener('DOMContentLoaded', () => {
        const session = getSession();
        if (!session) return;
        const nameEl = document.getElementById('user-name');
        const roleEl = document.getElementById('user-role');
        if (nameEl) nameEl.textContent = session.name || session.email || '';
        if (roleEl) roleEl.textContent = session.role || '';
    });
})();
