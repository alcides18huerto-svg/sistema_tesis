<?php
/**
 * recuperar.php — Recuperación de contraseña (público)
 *
 * Paso 1: el usuario ingresa su correo institucional y solicita un código.
 * Paso 2: ingresa el código recibido y su nueva contraseña.
 * El proceso real vive en recuperar_process.php (habla con Flask).
 */
// Endurecimiento de sesión (compatible con PHP 8.0 y 8.2).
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

if (isset($_SESSION['userSession'])) {
    $session = is_array($_SESSION['userSession']) ? $_SESSION['userSession'] : [];
    $role = strtoupper(trim((string)($session['role'] ?? 'TESISTA')));
    if ($role === 'ESTUDIANTE' || $role === 'STUDENT') { $role = 'TESISTA'; }
    if ($role === 'ADMIN') { $role = 'ADMINISTRADOR'; }
    $session['role'] = $role;
    $default_redirects = [
        'ADMINISTRADOR' => 'administrador/supervision.php',
        'SECRETARIA'    => 'secretaria/dashboard.php',
        'JURADO'        => 'jurado/listado.php',
        'TESISTA'       => 'tesista/dashboard.php',
    ];
    $redirect = isset($session['redirect']) ? str_replace('\\', '/', (string) $session['redirect']) : '';
    $redirect = str_replace('frontend/estudiante/', 'frontend/tesista/', $redirect);
    $redirect = str_replace('estudiante/', 'tesista/', $redirect);
    $redirect = ltrim($redirect, '/');
    $basename = strtolower(basename(parse_url($redirect, PHP_URL_PATH) ?: ''));
    if ($redirect === '' || preg_match('#^https?://#i', $redirect) || strpos($redirect, '..') !== false
        || in_array($basename, ['index.php', 'login.php', 'recuperar.php', 'logout.php'], true)) {
        $redirect = $default_redirects[$role] ?? 'tesista/dashboard.php';
    }
    $session['redirect'] = $redirect;
    $_SESSION['userSession'] = $session;
    header('Location: ' . $redirect);
    exit;
}

// Permitir pedir un código para otro correo
if (isset($_GET['reiniciar'])) {
    unset($_SESSION['reset_email']);
    header('Location: recuperar.php');
    exit;
}

if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

$reset_email = isset($_SESSION['reset_email']) ? (string) $_SESSION['reset_email'] : '';
$paso        = $reset_email !== '' ? 2 : 1;

// ── Mensajes (nunca se refleja entrada del usuario) ─────────────────────────
$ok_raw    = isset($_GET['ok']) ? trim($_GET['ok']) : '';
$error_raw = isset($_GET['error']) ? trim($_GET['error']) : '';
$ok_msg    = '';
$error_msg = '';

$ok_codes = [
    'codigo_enviado' => 'Si el correo está registrado, te enviamos un código de verificación. Revisa tu bandeja de entrada.',
    'clave_cambiada' => 'Tu contraseña fue actualizada correctamente. Ya puedes iniciar sesión.',
];
$error_codes = [
    'campos_vacios'          => 'Por favor, completa todos los campos solicitados.',
    'peticion_invalida'      => 'La petición no es válida. Inténtalo nuevamente.',
    'backend_no_disponible'  => 'El servidor no está disponible. Inténtalo más tarde.',
    'correo_no_configurado'  => 'El envío de correos no está configurado. Contacta al administrador del sistema.',
    'correo_no_enviado'      => 'No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.',
    'codigo_invalido'        => 'El código de verificación no es válido o ya expiró.',
    'codigo_expirado'        => 'El código de verificación expiró. Solicita uno nuevo.',
    'clave_corta'            => 'La nueva contraseña debe tener al menos 8 caracteres.',
    'claves_no_coinciden'    => 'Las contraseñas no coinciden. Verifícalas e inténtalo de nuevo.',
    'demasiados_intentos'    => 'Demasiados intentos. Espera un minuto antes de volver a intentar.',
];

if (isset($ok_codes[$ok_raw])) {
    $ok_msg = $ok_codes[$ok_raw];
}
if (isset($error_codes[$error_raw])) {
    $error_msg = $error_codes[$error_raw];
} elseif ($error_raw !== '') {
    $error_msg = 'No fue posible completar la acción. Inténtalo nuevamente.';
}

// Si ya se cambió la contraseña, no dejamos la sesión de recuperación activa
if ($ok_raw === 'clave_cambiada') {
    unset($_SESSION['reset_email']);
    $reset_email = '';
    $paso = 1;
}

$year = date('Y');
?>
<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#14532d">
    <title>Recuperar contraseña | UNHEVAL - Sistema de Tesis</title>
    <link rel="icon" type="image/png" href="assets/fonts/logo.png">

    <!-- Tipografía institucional local -->
    <link rel="stylesheet" href="assets/vendor/inter/inter.css?v=<?php echo @filemtime(__DIR__ . '/assets/vendor/inter/inter.css') ?: 1; ?>">

    <!-- Iconografía local -->
    <script src="assets/vendor/lucide/lucide.min.js?v=<?php echo @filemtime(__DIR__ . '/assets/vendor/lucide/lucide.min.js') ?: 1; ?>" defer></script>

    <style>
        :root {
            --green: #14532d;
            --green-dark: #166534;
            --ink: #0f172a;
            --muted: #475569;
            --line: #e2e8f0;
        }
        * { box-sizing: border-box; }
        .hidden { display: none !important; }
        .flex { display: flex; }

        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 6vh 5%;
            font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
            color: var(--ink);
            background: linear-gradient(180deg, #e6f4ec 0%, #f4faf7 40%, #fff 100%);
            -webkit-font-smoothing: antialiased;
        }

        .card {
            width: 100%;
            max-width: 430px;
            background: #fff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            padding: 34px 32px 30px;
            box-shadow: 0 22px 60px -28px rgba(11, 16, 51, .35);
        }

        .brand { text-align: center; margin-bottom: 18px; }
        .brand img { height: 58px; width: auto; margin: 0 auto 10px; display: block; }
        .brand .sys { font-size: 12px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: var(--green); }
        .brand .uni { font-size: 11px; color: var(--muted); margin-top: 3px; }

        h1 { font-size: 23px; font-weight: 800; text-align: center; margin: 0 0 6px; letter-spacing: -.02em; }
        .lead { text-align: center; font-size: 12.5px; color: var(--muted); margin: 0 0 22px; line-height: 1.5; }

        .field { margin-bottom: 18px; }
        .field label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px; color: #1e293b; }
        .control { position: relative; }
        .control .ico {
            position: absolute; inset: 0 auto 0 0; width: 42px;
            display: flex; align-items: center; justify-content: center;
            color: #94a3b8; pointer-events: none;
        }
        .control input {
            width: 100%; height: 46px; padding: 0 14px 0 42px;
            font: inherit; font-size: 14px; color: var(--ink);
            background: #f8fafc; border: 1.5px solid var(--line); border-radius: 8px;
            transition: border-color .2s, box-shadow .2s, background .2s;
        }
        .control input::placeholder { color: #94a3b8; }
        .control input:focus {
            outline: none; background: #fff; border-color: var(--green);
            box-shadow: 0 0 0 4px rgba(0, 112, 60, .14);
        }
        .control input:disabled { background: #eef2f6; color: #475569; }

        .btn-primary {
            width: 100%; height: 48px; margin-top: 4px;
            display: flex; align-items: center; justify-content: center; gap: 8px;
            font: inherit; font-size: 14.5px; font-weight: 700; color: #fff;
            background: linear-gradient(180deg, #008543 0%, var(--green) 55%, var(--green-dark) 100%);
            border: 0; border-radius: 10px; cursor: pointer;
            box-shadow: 0 8px 18px -6px rgba(0, 112, 60, .55);
            transition: filter .2s, transform .15s;
        }
        .btn-primary:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
        .btn-primary:disabled { opacity: .65; cursor: not-allowed; }

        .back { text-align: center; font-size: 12.5px; margin: 18px 0 0; }
        .back a, .alt a { color: var(--green); font-weight: 600; text-decoration: none; }
        .back a:hover, .alt a:hover { text-decoration: underline; }
        .alt { text-align: center; font-size: 12.5px; color: var(--muted); margin: 14px 0 0; }

        .alert {
            display: flex; align-items: flex-start; gap: 10px;
            margin-bottom: 18px; padding: 12px 14px;
            border-radius: 8px; border: 1px solid; border-left-width: 4px;
            font-size: 13px; line-height: 1.45;
        }
        .alert-error { background: #fef2f2; border-color: #fecaca; border-left-color: #ef4444; color: #b91c1c; }
        .alert-ok    { background: #ecfdf5; border-color: #a7f3d0; border-left-color: #10b981; color: #065f46; }

        .field-error { margin: 6px 0 0; font-size: 12px; font-weight: 600; color: #dc2626; }
        .field-hint  { margin: 6px 0 0; font-size: 11.5px; color: var(--muted); }
    </style>
</head>

<body>
    <main class="card">
        <header class="brand">
            <img src="assets/images/trasparet.png" alt="Escudo UNHEVAL">
            <div class="sys">Sistema de Tesis</div>
            <div class="uni">Universidad Nacional Hermilio Valdizán</div>
        </header>

        <h1><?php echo $paso === 2 ? 'Verifica tu código' : 'Recuperar contraseña'; ?></h1>
        <p class="lead">
            <?php if ($paso === 2): ?>
                Ingresa el código que enviamos a tu correo institucional y define una nueva contraseña.
            <?php else: ?>
                Escribe tu correo institucional y te enviaremos un código de verificación.
            <?php endif; ?>
        </p>

        <?php if ($ok_msg !== ''): ?>
        <div role="status" class="alert alert-ok">
            <i data-lucide="check-circle" width="18" height="18" style="margin-top:1px;flex:none"></i>
            <span><?php echo htmlspecialchars($ok_msg, ENT_QUOTES, 'UTF-8'); ?></span>
        </div>
        <?php endif; ?>

        <?php if ($error_msg !== ''): ?>
        <div role="alert" class="alert alert-error">
            <i data-lucide="alert-circle" width="18" height="18" style="margin-top:1px;flex:none"></i>
            <span><?php echo htmlspecialchars($error_msg, ENT_QUOTES, 'UTF-8'); ?></span>
        </div>
        <?php endif; ?>

        <?php if ($paso === 1): ?>
        <!-- ── Paso 1: solicitar el código ─────────────────────────────── -->
        <form id="solicitar-form" action="recuperar_process.php" method="POST" novalidate>
            <input type="hidden" name="csrf_token"
                value="<?php echo htmlspecialchars($_SESSION['csrf_token'], ENT_QUOTES, 'UTF-8'); ?>">
            <input type="hidden" name="action" value="solicitar">

            <div class="field">
                <label for="email">Correo institucional</label>
                <div class="control">
                    <span class="ico"><i data-lucide="mail" width="18" height="18"></i></span>
                    <input type="email" id="email" name="email" placeholder="nombre@unheval.edu.pe"
                        required autocomplete="email" autocapitalize="none" spellcheck="false">
                </div>
            </div>

            <button type="submit" class="btn-primary">
                <i data-lucide="send" width="18" height="18"></i>
                Enviar código
            </button>
        </form>
        <?php else: ?>
        <!-- ── Paso 2: código + nueva contraseña ───────────────────────── -->
        <form id="reset-form" action="recuperar_process.php" method="POST" novalidate>
            <input type="hidden" name="csrf_token"
                value="<?php echo htmlspecialchars($_SESSION['csrf_token'], ENT_QUOTES, 'UTF-8'); ?>">
            <input type="hidden" name="action" value="restablecer">
            <input type="hidden" name="email"
                value="<?php echo htmlspecialchars($reset_email, ENT_QUOTES, 'UTF-8'); ?>">

            <div class="field">
                <label for="email_view">Correo institucional</label>
                <div class="control">
                    <span class="ico"><i data-lucide="mail" width="18" height="18"></i></span>
                    <input type="email" id="email_view" value="<?php echo htmlspecialchars($reset_email, ENT_QUOTES, 'UTF-8'); ?>"
                        disabled>
                </div>
            </div>

            <div class="field">
                <label for="code">Código de verificación</label>
                <div class="control">
                    <span class="ico"><i data-lucide="shield-check" width="18" height="18"></i></span>
                    <input type="text" id="code" name="code" placeholder="6 dígitos" required
                        inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}">
                </div>
            </div>

            <div class="field">
                <label for="new_password">Nueva contraseña</label>
                <div class="control">
                    <span class="ico"><i data-lucide="lock" width="18" height="18"></i></span>
                    <input type="password" id="new_password" name="new_password" placeholder="Mínimo 8 caracteres"
                        required autocomplete="new-password" minlength="8">
                </div>
                <p class="field-hint">Debe tener al menos 8 caracteres.</p>
            </div>

            <div class="field">
                <label for="new_password2">Confirmar contraseña</label>
                <div class="control">
                    <span class="ico"><i data-lucide="lock-keyhole" width="18" height="18"></i></span>
                    <input type="password" id="new_password2" name="new_password2" placeholder="Repite la contraseña"
                        required autocomplete="new-password" minlength="8">
                </div>
                <p id="match-error" class="field-error hidden">Las contraseñas no coinciden.</p>
            </div>

            <button type="submit" class="btn-primary">
                <i data-lucide="key-round" width="18" height="18"></i>
                Cambiar contraseña
            </button>

            <p class="alt"><a href="recuperar.php?reiniciar=1">Usar otro correo</a></p>
        </form>
        <?php endif; ?>

        <p class="back"><a href="index.php">Volver al inicio de sesión</a></p>
    </main>

    <script>
        (function() {
            'use strict';

            document.addEventListener('DOMContentLoaded', function() {
                if (window.lucide && typeof window.lucide.createIcons === 'function') {
                    window.lucide.createIcons();
                }
            });

            var codeInput = document.getElementById('code');
            if (codeInput) {
                codeInput.addEventListener('input', function() {
                    this.value = this.value.replace(/\D/g, '').slice(0, 6);
                });
            }

            var form = document.getElementById('reset-form');
            if (form) {
                form.addEventListener('submit', function(event) {
                    var p1 = document.getElementById('new_password');
                    var p2 = document.getElementById('new_password2');
                    var err = document.getElementById('match-error');
                    if (p1.value !== p2.value) {
                        event.preventDefault();
                        err.classList.remove('hidden');
                        p2.focus();
                    } else {
                        err.classList.add('hidden');
                    }
                });
            }
        })();
    </script>
</body>

</html>
