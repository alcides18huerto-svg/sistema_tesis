<?php
/**
 * recuperar_process.php — Procesa el formulario de recuperación de contraseña.
 *
 * Acciones:
 *   solicitar    → POST /api/auth/forgot-password  (envía el código al correo)
 *   restablecer  → POST /api/auth/reset-password   (valida código + nueva clave)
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
    header('Location: recuperar.php');
    exit();
}

// ── CSRF ────────────────────────────────────────────────────────────────────
$csrf_ok = isset($_SESSION['csrf_token'], $_POST['csrf_token'])
    && hash_equals($_SESSION['csrf_token'], $_POST['csrf_token']);

if (!$csrf_ok) {
    header('Location: recuperar.php?error=peticion_invalida');
    exit();
}

$action = isset($_POST['action']) ? (string) $_POST['action'] : '';
$email  = isset($_POST['email']) ? trim($_POST['email']) : '';

require_once __DIR__ . '/includes/app_config.php';

/**
 * Llama a la API Flask y devuelve [http_code, data, curl_error].
 */
function call_api($path, array $payload)
{
    $ch = curl_init(backend_api_url($path));
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode($payload),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 8,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Accept: application/json',
        ],
    ]);
    $response   = curl_exec($ch);
    $http_code  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curl_error = curl_error($ch);
    curl_close($ch);
    return [$http_code, json_decode($response, true), $curl_error];
}

// ═══════════════════════════════════════════════════════════════════════════
// Acción: solicitar código
// ═══════════════════════════════════════════════════════════════════════════
if ($action === 'solicitar') {
    if ($email === '') {
        header('Location: recuperar.php?error=campos_vacios');
        exit();
    }

    list($http_code, $data, $curl_error) = call_api('/api/auth/forgot-password', ['email' => $email]);

    if ($curl_error || $http_code === 0) {
        header('Location: recuperar.php?error=backend_no_disponible');
        exit();
    }

    $code = (is_array($data) && isset($data['code'])) ? (string) $data['code'] : '';

    if ($http_code === 429) {
        header('Location: recuperar.php?error=demasiados_intentos');
        exit();
    }
    if ($http_code === 503 && $code === 'correo_no_configurado') {
        header('Location: recuperar.php?error=correo_no_configurado');
        exit();
    }

    if ($http_code === 200) {
        // Guardamos el correo en sesión para pasar al paso 2
        $_SESSION['reset_email'] = $email;
        header('Location: recuperar.php?ok=codigo_enviado');
        exit();
    }

    header('Location: recuperar.php?error=correo_no_enviado');
    exit();
}

// ═══════════════════════════════════════════════════════════════════════════
// Acción: restablecer contraseña
// ═══════════════════════════════════════════════════════════════════════════
if ($action === 'restablecer') {
    $code         = isset($_POST['code']) ? trim($_POST['code']) : '';
    $new_password = isset($_POST['new_password']) ? $_POST['new_password'] : '';
    $new_password2 = isset($_POST['new_password2']) ? $_POST['new_password2'] : '';

    if ($email === '' || $code === '' || $new_password === '' || $new_password2 === '') {
        header('Location: recuperar.php?error=campos_vacios');
        exit();
    }
    if (strlen($new_password) < 8) {
        header('Location: recuperar.php?error=clave_corta');
        exit();
    }
    if ($new_password !== $new_password2) {
        header('Location: recuperar.php?error=claves_no_coinciden');
        exit();
    }

    list($http_code, $data, $curl_error) = call_api('/api/auth/reset-password', [
        'email'        => $email,
        'code'         => $code,
        'new_password' => $new_password,
    ]);

    if ($curl_error || $http_code === 0) {
        header('Location: recuperar.php?error=backend_no_disponible');
        exit();
    }

    if ($http_code === 200) {
        unset($_SESSION['reset_email']);
        // Rotar el CSRF tras un cambio de credenciales
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        header('Location: recuperar.php?ok=clave_cambiada');
        exit();
    }

    if ($http_code === 429) {
        header('Location: recuperar.php?error=demasiados_intentos');
        exit();
    }

    $code_err = (is_array($data) && isset($data['code'])) ? (string) $data['code'] : '';
    $map = [
        'codigo_invalido' => 'codigo_invalido',
        'codigo_expirado' => 'codigo_expirado',
        'clave_corta'     => 'clave_corta',
    ];
    $target = isset($map[$code_err]) ? $map[$code_err] : 'codigo_invalido';
    header('Location: recuperar.php?error=' . $target);
    exit();
}

// Acción desconocida
header('Location: recuperar.php?error=peticion_invalida');
exit();
