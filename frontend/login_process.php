<?php
/**
 * login_process.php — Procesa el formulario de login
 * Llama al backend Flask (POST /api/auth/login) y guarda la sesión con JWT real.
 */
// Endurecimiento de sesión (compatible con PHP 8.0 y 8.2).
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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header("Location: index.php");
    exit();
}

// ── Protección CSRF: solo se acepta el login si trae el token de sesión ───────
$csrf_ok = isset($_SESSION['csrf_token'], $_POST['csrf_token'])
    && hash_equals($_SESSION['csrf_token'], $_POST['csrf_token']);

if (!$csrf_ok) {
    header("Location: index.php?error=peticion_invalida");
    exit();
}

$email    = isset($_POST['email'])    ? trim($_POST['email'])    : '';
$password = isset($_POST['password']) ? $_POST['password']       : ''; // sin trim: la contraseña puede tener espacios

if (empty($email) || empty($password)) {
    header("Location: index.php?error=campos_vacios");
    exit();
}

// Conservar el correo para precargarlo si el intento falla (UX)
$_SESSION['login_email'] = $email;

// ── Llamada al Backend Flask via cURL ─────────────────────────────────────────
require_once __DIR__ . '/includes/app_config.php';
$api_url = backend_api_url('/auth/login');
$payload = json_encode(['email' => $email, 'password' => $password]);

$ch = curl_init($api_url);
curl_setopt_array($ch, [
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 3,
    // El primer acierto valida el hash scrypt (coste alto): 5 s no alcanza.
    CURLOPT_TIMEOUT        => 15,
    CURLOPT_HTTPHEADER     => [
        'Content-Type: application/json',
        'Accept: application/json',
    ],
]);
$response     = curl_exec($ch);
$http_code    = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curl_errno   = curl_errno($ch);
$curl_error   = curl_error($ch);
curl_close($ch);

// ── Backend inaccesible (apagado, puerto cerrado) → servidor no disponible ────
if ($curl_error || $http_code === 0) {
    header('Location: index.php?error=backend_no_disponible');
    exit();
}

// ── Tiempo de espera agotado (el backend está vivo pero no respondió) ─────────
if ($curl_errno === 28) {
    header('Location: index.php?error=tiempo_agotado');
    exit();
}

$data = json_decode($response, true);
$code = (is_array($data) && isset($data['code'])) ? (string) $data['code'] : '';

// ── Cuenta bloqueada por intentos fallidos (423) → aviso con tiempo restante ──
if ($http_code === 423 && $code === 'cuenta_bloqueada') {
    $seg = isset($data['retry_after']) ? (int) $data['retry_after'] : 60;
    $seg = max(1, min(86400, $seg));
    header('Location: index.php?error=cuenta_bloqueada&seg=' . $seg);
    exit();
}

// ── Cuenta suspendida por la política de intentos (403) → debe reactivarla el admin
if ($http_code === 403 && $code === 'cuenta_suspensa') {
    header('Location: index.php?error=cuenta_suspensa');
    exit();
}

// ── Rate limit del backend (flask-limiter): 429 → mensaje amigable ──────────────
if ($http_code === 429) {
    header('Location: index.php?error=demasiados_intentos');
    exit();
}

// ── Credenciales inválidas: única respuesta que el backend devuelve con 401 ───
if ($http_code === 401) {
    header('Location: index.php?error=credenciales_invalidas');
    exit();
}

// ── Autenticación exitosa ──────────────────────────────────────────────────────
if ($http_code === 200 && isset($data['token'])) {
    unset($_SESSION['login_email']); // no hace falta conservar el correo
    $user = $data['user'];
    $role = strtoupper(trim((string)($user['role'] ?? 'TESISTA')));
    $role_aliases = [
        'ESTUDIANTE' => 'TESISTA',
        'STUDENT'    => 'TESISTA',
        'ADMIN'      => 'ADMINISTRADOR',
        'DOCENTE'    => 'JURADO',
        'TEACHER'    => 'JURADO',
    ];
    if (isset($role_aliases[$role])) {
        $role = $role_aliases[$role];
    }

    $redirect_map = [
        'ADMINISTRADOR' => 'administrador/supervision.php',
        'SECRETARIA'    => 'secretaria/dashboard.php',
        'JURADO'        => 'jurado/listado.php',
        'TESISTA'       => 'tesista/dashboard.php',
    ];
    $redirect = $redirect_map[$role] ?? 'index.php?error=acceso_denegado';

    // Contra la fijaci?n de sesi?n: rotar el ID despu?s del privilegio
    session_regenerate_id(true);

    // Token CSRF renovado tras el login, se regenera en cada acceso
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    $_SESSION['userSession'] = [
        'email'     => $user['email'],
        'role'      => $role,
        'token'     => $data['token'],
        'name'      => $user['first_name'] . ' ' . $user['last_name'],
        'user_id'   => $user['id'],
        'redirect'  => $redirect,
        'is_demo'   => false,
    ];
    header("Location: $redirect");
    exit();
}
// inválidas", ocultando la causa real (backend caído a medias, error 500…).
if (!is_array($data) || !isset($data['user'])) {
    if ($http_code >= 500) {
        header('Location: index.php?error=servidor_error');
        exit();
    }
    error_log('login_process.php: respuesta inesperada del backend (' . $http_code . '): ' . substr((string) $response, 0, 300));
    header('Location: index.php?error=respuesta_invalida');
    exit();
}

// ── Error de autenticación: el correo ya quedó guardado para precargarlo ──────
header("Location: index.php?error=credenciales_invalidas");
exit();