/**
 * auth.js — Autenticación y gestión de sesión (Frontend PHP + Flask JWT)
 * La sesión vive en PHP; el JWT se obtiene bajo demanda (api_token.php)
 * solo en memoria. No se persiste el token en localStorage.
 */

// ── Leer identidad de sesión desde el meta tag inyectado por PHP ─────────────
function getSession() {
    const meta = document.querySelector('meta[name="user-session"]');
    if (meta) {
        try {
            return JSON.parse(decodeURIComponent(meta.getAttribute('content')));
        } catch (e) {
            return null;
        }
    }
    return null;
}

// ── Verificar sesión activa en páginas protegidas ─────────────────────────────
function checkSession() {
    const session = getSession();
    if (!session) {
        // No hay sesión: redirigir al login PHP respetando la subcarpeta del proyecto
        window.location.href = loginUrl();
    }
    return session;
}

// ── Cerrar sesión ─────────────────────────────────────────────────────────────
function logout() {
    // Redirigir al logout PHP que destruye $_SESSION
    const depth = window.location.pathname.split('/').length - 2;
    const base  = '../'.repeat(depth > 0 ? depth : 1);
    window.location.href = base + 'logout.php';
}

// ── Calcular la URL del login de forma robusta ────────────────────────────────
// Busca la carpeta /frontend/ en la ruta actual para funcionar tanto en
// http://localhost/ como en subcarpetas tipo /vsc/SISTEMA-TESIS-UNHEVAL/.
function frontendBase() {
    const marker = '/frontend/';
    const path = window.location.pathname;
    const idx = path.indexOf(marker);
    return idx === -1 ? '../' : path.substring(0, idx + marker.length);
}

function loginUrl() {
    return frontendBase() + 'index.php';
}

// ── Obtener token JWT para llamadas a la API (memoria, bajo demanda) ─────────
async function getToken() {
    if (typeof getApiToken === 'function') return getApiToken();
    return null;
}

// ── Mostrar nombre y rol del usuario en la UI ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const session = getSession();
    if (!session) return;

    // Rellenar el nombre del usuario si existe el elemento en el navbar
    const nameEl = document.getElementById('user-name');
    const roleEl = document.getElementById('user-role');
    if (nameEl) nameEl.textContent = session.name || session.email || '';
    if (roleEl) roleEl.textContent = session.role || '';

});