<?php
/**
 * Configuración compartida del frontend PHP.
 *
 * Centraliza la URL base del backend Flask para proxy/login/logout/recuperación.
 * Puede sobreescribirse con la variable de entorno BACKEND_BASE_URL.
 */
if (!defined('APP_BACKEND_BASE_URL')) {
    $backendBase = getenv('BACKEND_BASE_URL');
    if (!is_string($backendBase) || trim($backendBase) === '') {
        $backendBase = 'http://127.0.0.1:5000';
    }
    $backendBase = rtrim(trim($backendBase), '/');
    define('APP_BACKEND_BASE_URL', $backendBase);
}

if (!function_exists('backend_api_url')) {
    /**
     * Construye una URL absoluta hacia la API Flask.
     *
     * @param string $path Ruta API, por ejemplo "/api/auth/login" o "/auth/login".
     * @return string
     */
    function backend_api_url($path = '')
    {
        $normalized = '/' . ltrim((string) $path, '/');
        if (strpos($normalized, '/api/') !== 0) {
            $normalized = '/api' . $normalized;
        }
        return APP_BACKEND_BASE_URL . $normalized;
    }
}
