/**
 * Cliente API REST para comunicación con Flask Backend (UNHEVAL).
 * -----------------------------------------------------------------
 * - JWT obtenido bajo demanda desde api_token.php (sesión PHP), solo en memoria.
 * - Requests pasan por proxy.php en el mismo origen Apache.
 * - Contrato compatible: éxito => data; fallo => { error, isOffline, status, code, data }.
 * - Opcionalmente puede lanzar ApiError con { throwOnError: true }.
 */
(function () {
    'use strict';

    class ApiError extends Error {
        constructor(message, opts = {}) {
            super(message || 'Error de API');
            this.name = 'ApiError';
            this.status = opts.status ?? 0;
            this.code = opts.code || null;
            this.data = opts.data;
            this.isOffline = !!opts.isOffline;
            this.isApiError = true;
        }
    }

    function frontendBase() {
        if (window.APP_CONFIG && window.APP_CONFIG.frontendBase) return window.APP_CONFIG.frontendBase;
        if (typeof window.frontendBase === 'function') return window.frontendBase();
        const marker = '/frontend/';
        const path = window.location.pathname || '/';
        const idx = path.toLowerCase().indexOf(marker);
        return idx !== -1 ? path.substring(0, idx + marker.length) : '../';
    }

    function proxyUrl() {
        return (window.APP_CONFIG && window.APP_CONFIG.apiProxyUrl)
            || window.API_PROXY_URL
            || (frontendBase() + 'proxy.php');
    }

    function tokenUrl() {
        return (window.APP_CONFIG && window.APP_CONFIG.apiTokenUrl)
            || window.API_TOKEN_URL
            || (frontendBase() + 'api_token.php');
    }

    function getApiEndpointUrl(endpoint) {
        const raw = String(endpoint || '');
        // URLs absolutas (p. ej. descargas externas) se respetan tal cual.
        if (/^https?:\/\//i.test(raw)) return raw;

        let cleanEndpoint = raw.startsWith('/') ? raw : `/${raw}`;

        // proxy.php solo admite rutas bajo /api/*. El frontend invoca los
        // servicios sin ese prefijo ('/users/', '/theses/', ...), así que se
        // normaliza aquí en un único punto.
        if (cleanEndpoint !== '/api' && !cleanEndpoint.startsWith('/api/')) {
            cleanEndpoint = '/api' + cleanEndpoint;
        }

        return `${proxyUrl()}?path=${encodeURIComponent(cleanEndpoint)}`;
    }

    // Compatibilidad con código existente.
    const API_BASE_URL = proxyUrl() + '?path=';

    let cachedToken = null;
    let tokenPromise = null;

    function getStoredSession() {
        const meta = document.querySelector('meta[name="user-session"]');
        if (!meta) return null;
        try {
            return JSON.parse(decodeURIComponent(meta.getAttribute('content') || ''));
        } catch (e) {
            console.warn('[API] Sesión PHP inválida:', e.message);
            return null;
        }
    }

    async function getApiToken(forceRefresh = false) {
        if (forceRefresh) {
            cachedToken = null;
            tokenPromise = null;
        }
        if (cachedToken) return cachedToken;
        if (tokenPromise) return tokenPromise;

        tokenPromise = (async () => {
            const url = tokenUrl() + (tokenUrl().includes('?') ? '&' : '?') + 'ts=' + Date.now();
            const resp = await fetch(url, { credentials: 'same-origin' });
            if (!resp.ok) {
                cachedToken = null;
                return null;
            }
            const data = await resp.json().catch(() => ({}));
            cachedToken = data.token || null;
            return cachedToken;
        })().finally(() => { tokenPromise = null; });

        return tokenPromise;
    }

    function getCachedToken() {
        return cachedToken;
    }

    function isFormData(body) {
        return typeof FormData !== 'undefined' && body instanceof FormData;
    }

    function isUrlSearchParams(body) {
        return typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams;
    }

    async function parseResponse(response, responseType) {
        if (responseType === 'blob') return response.blob();
        if (responseType === 'arrayBuffer') return response.arrayBuffer();
        if (responseType === 'text') return response.text();
        if (responseType === 'response') return response;

        const ct = (response.headers.get('content-type') || '').toLowerCase();
        if (response.status === 204) return null;
        if (responseType === 'json' || ct.includes('application/json')) {
            return response.json().catch(() => ({}));
        }
        if (ct.includes('text/') || ct.includes('application/xml')) {
            return response.text().catch(() => '');
        }
        // Fallback: intenta JSON, luego texto.
        const text = await response.text().catch(() => '');
        try { return text ? JSON.parse(text) : null; } catch (_) { return text; }
    }

    function normalizeError(err, fallback = {}) {
        if (err && err.isApiError) return err;
        if (err && err.name === 'AbortError') {
            return new ApiError('La solicitud tardó demasiado.', { status: 0, code: 'timeout', isOffline: true });
        }
        return new ApiError(err?.message || fallback.message || 'Error de red', {
            status: fallback.status ?? 0,
            code: fallback.code || 'network_error',
            data: fallback.data,
            isOffline: fallback.isOffline ?? true,
        });
    }

    const api = {
        ApiError,
        getApiEndpointUrl,
        getApiToken,
        getCachedToken,
        getStoredSession,

        async request(endpoint, options = {}, _retried = false) {
            const opts = options || {};
            const throwOnError = !!opts.throwOnError;
            const responseType = opts.responseType || 'auto';
            const isAuthEndpoint = String(endpoint).indexOf('/auth/') !== -1;
            const method = (opts.method || 'GET').toUpperCase();
            let token = cachedToken;
            if (!token) token = await getApiToken();

            const headers = { ...(opts.headers || {}) };
            const bodyIsForm = isFormData(opts.body);
            const bodyIsParams = isUrlSearchParams(opts.body);
            const hasBody = opts.body !== undefined && opts.body !== null;
            const shouldSetJson = hasBody && !bodyIsForm && !bodyIsParams && !(opts.body instanceof Blob) && !(opts.body instanceof ArrayBuffer);
            if (shouldSetJson && !Object.keys(headers).some(h => h.toLowerCase() === 'content-type')) {
                headers['Content-Type'] = 'application/json';
            }
            if (token && !Object.keys(headers).some(h => h.toLowerCase() === 'authorization')) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            let body = opts.body;
            if (shouldSetJson && typeof body !== 'string') {
                body = JSON.stringify(body);
            }

            const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timeoutMs = Number(opts.timeoutMs || 0);
            let timeoutId = null;
            if (controller && timeoutMs > 0) {
                timeoutId = setTimeout(() => controller.abort(), timeoutMs);
            }

            try {
                const response = await fetch(getApiEndpointUrl(endpoint), {
                    ...opts,
                    method,
                    body,
                    credentials: opts.credentials || 'same-origin',
                    headers,
                    signal: controller ? (opts.signal || controller.signal) : opts.signal,
                });

                if ((response.status === 401 || response.status === 403) && !_retried && !isAuthEndpoint) {
                    cachedToken = null;
                    const fresh = await getApiToken(true);
                    if (fresh && fresh !== token) {
                        if (timeoutId) clearTimeout(timeoutId);
                        return this.request(endpoint, options, true);
                    }
                    // Token caducado/revocado y no hay uno nuevo: cerrar sesión
                    // en lugar de seguir enviando peticiones con un JWT muerto.
                    if (response.status === 401) {
                        if (timeoutId) clearTimeout(timeoutId);
                        const logoutUrl = (window.APP_CONFIG && window.APP_CONFIG.logoutUrl)
                            || '../logout.php';
                        if (typeof window.submitLogout === 'function') window.submitLogout(logoutUrl);
                        else window.location.href = logoutUrl;
                        return { error: 'Sesión expirada', status: 401, isAuthError: true };
                    }
                }

                const data = await parseResponse(response, responseType);
                if (!response.ok) {
                    const message = (data && typeof data === 'object' && (data.message || data.error))
                        ? (data.message || data.error)
                        : `Error HTTP ${response.status}`;
                    const err = new ApiError(message, {
                        status: response.status,
                        code: data && typeof data === 'object' ? data.code : null,
                        data,
                        isOffline: response.status === 502 || response.status === 503 || response.status === 504,
                    });
                    if (throwOnError) throw err;
                    return { error: err.message, isOffline: err.isOffline, status: err.status, code: err.code, data: err.data };
                }
                return data;
            } catch (error) {
                const err = normalizeError(error);
                console.error(`[API] Solicitud fallida a ${endpoint}:`, err.message);
                if (throwOnError) throw err;
                return { error: err.message, isOffline: err.isOffline, status: err.status, code: err.code, data: err.data };
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
            }
        },

        requestStrict(endpoint, options = {}) {
            return this.request(endpoint, { ...options, throwOnError: true });
        },

        get(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'GET' }); },
        post(endpoint, body, options = {}) { return this.request(endpoint, { ...options, method: 'POST', body }); },
        put(endpoint, body, options = {}) { return this.request(endpoint, { ...options, method: 'PUT', body }); },
        patch(endpoint, body, options = {}) { return this.request(endpoint, { ...options, method: 'PATCH', body }); },
        delete(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'DELETE' }); },

        // Helpers para migración progresiva (Phase 5)
        getBlob(endpoint, options = {}) {
            return this.request(endpoint, { ...options, method: 'GET', responseType: 'blob', throwOnError: true });
        },
        postForm(endpoint, formData, options = {}) {
            return this.request(endpoint, { ...options, method: 'POST', body: formData, throwOnError: true });
        }
    };

    window.ApiError = ApiError;
    window.getApiEndpointUrl = getApiEndpointUrl;
    window.API_BASE_URL = API_BASE_URL;
    window.getApiToken = getApiToken;
    window.getCachedToken = getCachedToken;
    window.getStoredSession = getStoredSession;
    window.api = api;
})();
