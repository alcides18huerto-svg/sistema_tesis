<?php
/**
 * api_token.php — Entrega el token JWT de la sesión PHP al cliente JS.
 * ----------------------------------------------------------------------
 * Es el ÚNICO punto que expone el token al navegador, y solo tras validar
 * la sesión PHP. Así el JWT no viaja embebido en el HTML de cada página.
 */
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    ]);
    session_start();
}

header('Content-Type: application/json');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');

if (!isset($_SESSION['userSession']) || empty($_SESSION['userSession']['token'])) {
    http_response_code(401);
    echo json_encode(['error' => 'No autenticado']);
    exit;
}

echo json_encode(['token' => $_SESSION['userSession']['token']]);