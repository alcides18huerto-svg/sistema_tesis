/**
 * Cliente API REST para comunicación con Flask Backend (UNHEVAL)
 * --------------------------------------------------------------
 * El token JWT NO se guarda en localStorage ni viene en el HTML:
 * se obtiene bajo demanda desde api_token.php (misma sesión PHP)
 * y se mantiene solo en memoria durante la página.
 *
 * Utiliza proxy.php bajo el mismo Apache (puerto 80).
 * De este modo, cualquier cliente externo (red LAN, Wi-Fi, Ngrok)
 * carga datos sin bloqueo de Firewall en el puerto 5000 ni errores CORS.
 */
function getApiEndpointUrl(endpoint) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const proxyBase = (window.API_PROXY_URL || '../proxy.php');
    const qIndex = cleanEndpoint.indexOf('?');
    const path = qIndex === -1 ? cleanEndpoint : cleanEndpoint.slice(0, qIndex);
    const qs = qIndex === -1 ? '' : cleanEndpoint.slice(qIndex + 1);
    return `${proxyBase}?path=${encodeURIComponent(path)}${qs ? '&' + qs : ''}`;
}

// Por compatibilidad con visor de archivos directos
const API_BASE_URL = (window.API_PROXY_URL || '../proxy.php') + '?path=';

let cachedToken = null;
let tokenPromise = null;

/** Identidad de la sesión (sin token) desde el meta tag inyectado por PHP. */
function getStoredSession() {
    const meta = document.querySelector('meta[name="user-session"]');
    if (meta) {
        try {
            return JSON.parse(decodeURIComponent(meta.getAttribute('content')));
        } catch (e) {
            console.warn('[API] Sesión PHP inválida:', e.message);
        }
    }
    return null;
}

/** Obtiene el token JWT desde la sesión PHP (cacheado en memoria). */
async function getApiToken() {
    if (cachedToken) return cachedToken;
    if (tokenPromise) return tokenPromise;

    tokenPromise = (async () => {
        // Todas las páginas del frontend viven en un subdirectorio bajo /frontend/;
        // api_token.php está en la raíz del frontend. Las páginas pueden
        // sobrescribir window.API_TOKEN_URL si su profundidad difiere.
        const url = (window.API_TOKEN_URL || '../api_token.php') + '?ts=' + Date.now();
        const resp = await fetch(url, { credentials: 'same-origin' });
        if (!resp.ok) {
            cachedToken = null;
            return null;
        }
        const data = await resp.json();
        cachedToken = data.token || null;
        return cachedToken;
    })().finally(() => { tokenPromise = null; });

    return tokenPromise;
}

/** Token en memoria (null si aún no se cargó). Sincrónico por compatibilidad. */
function getCachedToken() {
    return cachedToken;
}

const api = {
    async request(endpoint, options = {}, _retried = false) {
        let token = cachedToken;
        if (!token) token = await getApiToken();

        const headers = {
            ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            ...options.headers
        };

        try {
            const requestUrl = getApiEndpointUrl(endpoint);
            const response = await fetch(requestUrl, {
                ...options,
                credentials: 'same-origin',
                headers
            });

            // 401/403 con token: puede estar vencido o la sesión PHP haber sido
            // renovada. Se descarta el token en memoria y se reintenta UNA vez
            // pidiendo uno nuevo a api_token.php. Nunca se reintenta la autenticación.
            const isAuthEndpoint = endpoint.indexOf('/auth/') !== -1;
            if ((response.status === 401 || response.status === 403) && !_retried && !isAuthEndpoint) {
                cachedToken = null;
                const fresh = await getApiToken();
                if (fresh && fresh !== token) {
                    return this.request(endpoint, options, true);
                }
            }

            const data = response.status === 204 ? null : await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || data.error || `Error HTTP ${response.status}`);
            }
            return data;
        } catch (error) {
            console.error(`[API] Solicitud fallida a ${endpoint}:`, error.message);
            return { error: error.message, isOffline: true };
        }
    },

    get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    },

    post(endpoint, body) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(body)
        });
    },

    put(endpoint, body) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(body)
        });
    },

    delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }
};

/** Exponer utilidades para módulos que descargan documentos directamente. */
window.getApiToken = getApiToken;
window.getCachedToken = getCachedToken;
window.getStoredSession = getStoredSession;
window.api = api;