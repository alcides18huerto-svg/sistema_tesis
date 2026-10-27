/**
 * Manejo de Sesión de Usuario UNHEVAL
 * -----------------------------------
 * La sesión vive en PHP (cookie HttpOnly). El token JWT se obtiene bajo
 * demanda vía api_token.php y se cachea en memoria; NADA se guarda en
 * localStorage para no dejar sesiones persistentes ante un XSS.
 */
const sessionManager = {
    getUser() {
        return window.getStoredSession ? getStoredSession() : null;
    },

    getRole() {
        const user = this.getUser();
        return user ? user.role : null;
    },

    async getToken() {
        if (typeof getApiToken === 'function') return getApiToken();
        return null;
    },

    isAuthenticated() {
        return !!this.getUser();
    },

    hasRole(role) {
        return this.getRole() === role;
    },

    logout() {
        window.location.href = '../logout.php';
    }
};