<?php
// Endurecimiento de sesión (compatible con PHP 8.0 y 8.2).
ini_set('session.use_strict_mode', '1');
ini_set('session.cookie_httponly', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

require_once __DIR__ . '/includes/app_config.php';

// Revocar el JWT en el backend Flask ANTES de destruir la sesión PHP.
// Si el backend está caído el logout local igual se completa.
if (isset($_SESSION['userSession']['token'])) {
    $ch = curl_init(backend_api_url('/auth/logout'));
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 2,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $_SESSION['userSession']['token'],
        ],
    ]);
    curl_exec($ch);
    curl_close($ch);
}

// Borra también la cookie de sesión del navegador para evitar reutilización.
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 42000,
        'path'     => $params['path'],
        'domain'   => $params['domain'],
        'secure'   => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => 'Lax',
    ]);
}

$_SESSION = [];
session_unset();
session_destroy();
header('Location: index.php');
exit();