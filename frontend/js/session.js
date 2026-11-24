/**
 * Manejo de sesión de usuario UNHEVAL.
 * La sesión vive en PHP; el token JWT se obtiene bajo demanda y solo en memoria.
 */
(function () {
    'use strict';

    function frontendBase() {
        if (window.APP_CONFIG && window.APP_CONFIG.frontendBase) return window.APP_CONFIG.frontendBase;
        const marker = '/frontend/';
        const path = window.location.pathname || '/';
        const idx = path.toLowerCase().indexOf(marker);
        return idx !== -1 ? path.substring(0, idx + marker.length) : '../';
    }

    const sessionManager = {
        getUser() {
            return window.getStoredSession ? window.getStoredSession() : (window.getSession ? window.getSession() : null);
        },
        getRole() {
            const user = this.getUser();
            return user ? user.role : null;
        },
        async getToken() {
            if (typeof window.getApiToken === 'function') return window.getApiToken();
            return null;
        },
        isAuthenticated() {
            return !!this.getUser();
        },
        hasRole(role) {
            return this.getRole() === role;
        },
        logout() {
            const url = (window.APP_CONFIG && window.APP_CONFIG.logoutUrl) || (frontendBase() + 'logout.php');
            window.location.href = url;
        }
    };

    window.sessionManager = sessionManager;
})();
