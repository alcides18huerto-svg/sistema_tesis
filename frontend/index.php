<?php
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

// CSRF token para el formulario de login
if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

// Capturar y mapear errores a mensajes seguros (nada del usuario se refleja)
$error_raw   = isset($_GET['error']) ? trim($_GET['error']) : '';
$error_msg   = '';
$lock_secs   = 0; // segundos restantes de bloqueo (si aplica)

/**
 * Duración legible a partir de segundos (para el bloqueo escalonado).
 */
function format_duracion($seg)
{
    $seg  = (int) $seg;
    $h    = intdiv($seg, 3600);
    $m    = intdiv($seg % 3600, 60);
    $s    = $seg % 60;
    $part = [];
    if ($h > 0) {
        $part[] = $h . ' hora' . ($h !== 1 ? 's' : '') . ($m > 0 ? ' ' . $m . ' minuto' . ($m !== 1 ? 's' : '') : '');
    } elseif ($m > 0) {
        $part[] = $m . ' minuto' . ($m !== 1 ? 's' : '') . ($s > 0 ? ' ' . $s . ' segundo' . ($s !== 1 ? 's' : '') : '');
    } else {
        $part[] = max(1, $s) . ' segundo' . ((max(1, $s)) !== 1 ? 's' : '');
    }
    return implode('', $part);
}

if ($error_raw === 'cuenta_bloqueada') {
    $lock_secs = isset($_GET['seg']) ? (int) $_GET['seg'] : 60;
    if ($lock_secs < 1) {
        $lock_secs = 1;
    }
    if ($lock_secs > 86400) {
        $lock_secs = 86400;
    }
    $error_msg = 'Demasiados intentos fallidos. Tu acceso está bloqueado por '
        . format_duracion($lock_secs) . '.';
} elseif ($error_raw === 'cuenta_suspensa') {
    $error_msg = 'Tu cuenta fue suspendida por intentos fallidos. '
        . 'Contacta al administrador del sistema para reactivarla.';
} else {
    $error_codes = [
        'campos_vacios'          => 'Por favor, ingresa tu correo institucional y contraseña.',
        'credenciales_invalidas' => 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.',
        'demasiados_intentos'    => 'Demasiados intentos de acceso. Espera un minuto antes de volver a intentar.',
        'peticion_invalida'      => 'La petición no es válida. Inténtalo nuevamente.',
        'backend_no_disponible'  => 'El servidor de autenticación no está disponible. Inicia Flask e inténtalo nuevamente.',
        'tiempo_agotado'         => 'El servidor tardó demasiado en responder. Inténtalo de nuevo en unos segundos.',
        'servidor_error'         => 'El servidor de autenticación reportó un error interno. Revisa la consola de Flask.',
        'respuesta_invalida'     => 'Respuesta inesperada del servidor de autenticación. Inténtalo nuevamente.',
        'acceso_denegado'        => 'No tienes permiso para acceder a esa sección.',
    ];
    if (isset($error_codes[$error_raw])) {
        $error_msg = $error_codes[$error_raw];
    } elseif (!empty($error_raw)) {
        $error_msg = 'No fue posible completar la acción. Verifica tus datos.';
    }
}

// Precargar el correo del último intento fallido (evita volver a escribirlo)
$prefill_email = '';
if (isset($_SESSION['login_email']) && is_string($_SESSION['login_email'])) {
    $prefill_email = $_SESSION['login_email'];
    unset($_SESSION['login_email']);
}

// Cache-busting del CSS compilado (igual que header.php)
$css_version = @filemtime(__DIR__ . '/assets/css/app.css') ?: time();
$year        = date('Y');
?>
<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#14532d">
    <title>Iniciar sesión | UNHEVAL - Sistema de Tesis</title>
    <link rel="icon" type="image/png" href="assets/fonts/logo.png">
    <meta name="description"
        content="Portal de inicio de sesión del Sistema de Tesis de la Universidad Nacional Hermilio Valdizán.">

    <!-- Tipografía institucional local -->
    <link rel="stylesheet" href="assets/vendor/inter/inter.css?v=<?php echo @filemtime(__DIR__ . '/assets/vendor/inter/inter.css') ?: 1; ?>">

    <!-- Tailwind compilado (no CDN) -->
    <link rel="stylesheet" href="assets/css/app.css?v=<?php echo $css_version; ?>">

    <!-- Iconografía local -->
    <script src="assets/vendor/lucide/lucide.min.js?v=<?php echo @filemtime(__DIR__ . '/assets/vendor/lucide/lucide.min.js') ?: 1; ?>" defer></script>

    <style>
        /* Estilos autocontenidos: no dependen de que Tailwind haya compilado estas clases */
        :root {
            --green: #14532d;
            --green-dark: #166534;
            --gold: #f2c230;
            --ink: #0f172a;
            --muted: #475569;
            --line: #e2e8f0;
        }

        * { box-sizing: border-box; }
        .hidden { display: none !important; }
        .flex { display: flex; }

        body {
            margin: 0;
            font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
            color: var(--ink);
            background: #fff;
            -webkit-font-smoothing: antialiased;
        }

        /* ── Layout dividido ───────────────────────────────────────── */
        .split {
            display: grid;
            grid-template-columns: minmax(0, 1fr) 70%;
            height: 100vh;
            height: 100dvh;
            overflow: hidden;
        }

        /* ── Panel izquierdo (formulario) ──────────────────────────── */
        .panel-form {
            display: flex;
            flex-direction: column;
            padding: 7vh 10% 4.5vh;
            background: #fff;
            position: relative;
            z-index: 2;
            overflow-y: auto;
            box-shadow: 10px 0 44px rgba(11, 16, 51, .18);
        }

        .brand { text-align: center; margin-bottom: 2vh; }
        .brand img { height: 66px; width: auto; margin: 0 auto 12px; display: block; }
        .brand .sys { font-size: 12.5px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: var(--green); }
        .brand .uni { font-size: 11.5px; color: var(--muted); margin-top: 3px; }

        .form-wrap { width: 100%; }
        .form-wrap h1 { font-size: 30px; font-weight: 800; text-align: center; margin: 0 0 1.6vh; letter-spacing: -.02em; color: var(--ink); }
        .form-wrap .lead { text-align: center; font-size: 12.5px; color: var(--muted); margin: 0 0 4.2vh; line-height: 1.5; }

        .field { margin-bottom: 2.6vh; }
        .field label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px; color: #1e293b; }
        .control { position: relative; }
        .control .ico {
            position: absolute; inset: 0 auto 0 0; width: 44px;
            display: flex; align-items: center; justify-content: center;
            color: #94a3b8; pointer-events: none; transition: color .2s;
        }
        .control input {
            width: 100%;
            height: 46px;
            padding: 0 14px 0 44px;
            font: inherit; font-size: 14px; color: var(--ink);
            background: #f8fafc;
            border: 1.5px solid var(--line);
            border-radius: 8px;
            transition: border-color .2s, box-shadow .2s, background .2s;
        }
        .control input::placeholder { color: #94a3b8; }
        .control input:hover { border-color: #94a3b8; }
        .control input:focus {
            outline: none; background: #fff;
            border-color: var(--green);
            box-shadow: 0 0 0 4px rgba(0, 112, 60, .14);
        }
        .control:focus-within .ico { color: var(--green); }
        .control input#password { padding-right: 46px; }

        .toggle-pass {
            position: absolute; inset: 0 0 0 auto; width: 46px;
            display: flex; align-items: center; justify-content: center;
            background: none; border: 0; cursor: pointer; color: #94a3b8;
            border-radius: 0 8px 8px 0; transition: color .2s;
        }
        .toggle-pass:hover { color: var(--green); }
        .toggle-pass:focus-visible { outline: 2px solid rgba(0, 112, 60, .45); outline-offset: -2px; }

        .field-error { margin: 6px 0 0; font-size: 12px; font-weight: 600; color: #dc2626; }
        .caps { margin: 6px 0 0; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: #d97706; }

        .input-invalid { border-color: #ef4444 !important; background-color: #fef2f2 !important; }
        .input-invalid:focus { box-shadow: 0 0 0 4px rgba(239, 68, 68, .16) !important; }

        /* ── Botón principal ───────────────────────────────────────── */
        .btn-primary {
            width: 100%; height: 48px; margin-top: .6vh;
            display: flex; align-items: center; justify-content: center; gap: 8px;
            font: inherit; font-size: 14.5px; font-weight: 700; color: #fff;
            background: linear-gradient(180deg, #008543 0%, var(--green) 55%, var(--green-dark) 100%);
            border: 0; border-radius: 10px; cursor: pointer;
            box-shadow: 0 8px 18px -6px rgba(0, 112, 60, .55);
            transition: transform .15s, box-shadow .2s, filter .2s;
        }
        .btn-primary:hover:not(:disabled) { filter: brightness(1.08); box-shadow: 0 12px 26px -8px rgba(0, 112, 60, .65); transform: translateY(-2px); }
        .btn-primary:active:not(:disabled) { transform: translateY(0); }
        .btn-primary:focus-visible { outline: 3px solid rgba(0, 112, 60, .35); outline-offset: 2px; }
        .btn-primary:disabled { opacity: .65; cursor: not-allowed; box-shadow: none; }
        .btn-primary .inner { display: flex; align-items: center; gap: 8px; }

        .help { text-align: center; font-size: 12px; color: var(--muted); margin: 2.6vh 0 0; line-height: 1.5; }
        .help a { color: var(--green); font-weight: 600; text-decoration: none; }
        .help a:hover { text-decoration: underline; }
        .help a:focus-visible { outline: 2px solid rgba(0, 112, 60, .45); outline-offset: 2px; border-radius: 4px; }

        .foot { margin-top: auto; padding-top: 2vh; text-align: center; font-size: 11.5px; color: #94a3b8; line-height: 1.65; }
        .foot .secure { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); margin-bottom: 4px; }

        /* ── Alertas ───────────────────────────────────────────────── */
        .alert {
            display: flex; align-items: flex-start; gap: 10px;
            margin-bottom: 20px; padding: 12px 14px;
            border-radius: 8px; border: 1px solid; font-size: 13px; line-height: 1.45;
            border-left-width: 4px;
        }
        .alert-error { background: #fef2f2; border-color: #fecaca; border-left-color: #ef4444; color: #b91c1c; }
        .alert-lock  { background: #fffbeb; border-color: #fde68a; border-left-color: #f59e0b; color: #92400e; }
        .alert .msg { flex: 1; }
        .alert .close { background: none; border: 0; padding: 2px; cursor: pointer; color: inherit; opacity: .6; border-radius: 4px; }
        .alert .close:hover { opacity: 1; }
        .alert .count { display: block; margin-top: 4px; font-weight: 700; }
        .text-green-700 { color: #15803d; }

        /* ── Panel derecho (foto) ────────────────────────────────────── */
        .panel-visual {
            position: relative; overflow: hidden;
            background: #166534;
        }
        .panel-visual .scene {
            position: absolute; inset: 0;
            width: 100%; height: 100%; display: block;
            object-fit: cover;
            object-position: center;
        }
        /* Capa verde oscura translúcida en todo el panel derecho (70%) */
        .panel-visual::after {
            content: '';
            position: absolute;
            inset: 0;
            background: rgba(0, 77, 40, 0.6);
            z-index: 1;
            pointer-events: none;
        }
        /* Marca de agua: logo a caballo del borde derecho (solo se ve la mitad,
           que llega hasta el centro del panel de 70vw) */
        .panel-visual .watermark-logo {
            position: absolute;
            right: 0;
            top: 50%;
            transform: translate(50%, -50%);
            width: 70vw;
            height: auto;
            display: block;
            z-index: 2;
            pointer-events: none;
            opacity: .75;
            background: transparent !important;
            border-radius: 0 !important;
            box-shadow: none !important;
        }

        /* ── Animaciones ───────────────────────────────────────────── */
        @keyframes slideIn { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: none; } }
        @keyframes alertIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
        @keyframes shake {
            10%, 90% { transform: translateX(-2px); }
            20%, 80% { transform: translateX(4px); }
            30%, 50%, 70% { transform: translateX(-6px); }
            40%, 60% { transform: translateX(6px); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .panel-form { animation: slideIn .6s cubic-bezier(.16, 1, .3, 1) both; }
        .login-alert { animation: alertIn .3s ease-out both; }
        .shake { animation: shake .45s cubic-bezier(.36, .07, .19, .97) both; }
        .spinner {
            width: 16px; height: 16px;
            border: 2px solid rgba(255, 255, 255, .35); border-top-color: #fff;
            border-radius: 50%; animation: spin .7s linear infinite;
        }

        /* ── Responsive ────────────────────────────────────────────── */
        @media (max-width: 960px) {
            .split { grid-template-columns: 1fr; height: auto; overflow: visible; }
            .panel-visual { display: none; }
            .panel-form {
                box-shadow: none; min-height: 100vh; overflow: visible;
                background: linear-gradient(180deg, #e6f4ec 0%, #f4faf7 220px, #fff 420px);
            }
        }
        @media (max-width: 480px) {
            .panel-form { padding: 5vh 6% 4vh; }
            .form-wrap h1 { font-size: 25px; }
        }

        @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after { animation: none !important; transition: none !important; }
        }
    </style>
</head>

<body>
    <div class="split">

        <!-- ═════════ Panel izquierdo: formulario ═════════ -->
        <main id="login-card" class="panel-form">

            <header class="brand">
                <img src="assets/images/trasparet.png" alt="Escudo UNHEVAL">
                <div class="sys">Sistema de Tesis</div>
                <div class="uni">Universidad Nacional Hermilio Valdizán</div>
            </header>

            <section class="form-wrap">
                <h1>Iniciar sesión</h1>

                <?php if ($error_msg !== ''): ?>
                <div id="login-alert" role="alert"
                    class="login-alert alert <?php echo $lock_secs > 0 ? 'alert-lock' : 'alert-error'; ?>">
                    <i data-lucide="<?php echo $lock_secs > 0 ? 'clock' : 'alert-circle'; ?>" width="18" height="18"
                        style="margin-top:1px;flex:none"></i>
                    <span class="msg">
                        <?php echo htmlspecialchars($error_msg, ENT_QUOTES, 'UTF-8'); ?>
                        <?php if ($lock_secs > 0): ?>
                        <span id="lock-countdown" class="count" data-remaining="<?php echo $lock_secs; ?>">
                            Puedes volver a intentarlo en <?php echo format_duracion($lock_secs); ?>.
                        </span>
                        <?php endif; ?>
                    </span>
                    <button type="button" id="alert-close" aria-label="Cerrar mensaje" class="close">
                        <i data-lucide="x" width="16" height="16"></i>
                    </button>
                </div>
                <?php endif; ?>

                <form id="login-form" action="login_process.php" method="POST" autocomplete="on" novalidate>
                    <input type="hidden" name="csrf_token"
                        value="<?php echo htmlspecialchars($_SESSION['csrf_token'], ENT_QUOTES, 'UTF-8'); ?>">

                    <!-- Correo institucional -->
                    <div class="field">
                        <label for="email">Correo institucional</label>
                        <div class="control">
                            <span class="ico"><i data-lucide="mail" width="18" height="18"></i></span>
                            <input type="email" id="email" name="email"
                                value="<?php echo htmlspecialchars($prefill_email, ENT_QUOTES, 'UTF-8'); ?>"
                                placeholder="nombre@unheval.edu.pe" required autocomplete="email"
                                autocapitalize="none" spellcheck="false" aria-describedby="email-error">
                        </div>
                        <p id="email-error" role="alert" class="field-error hidden"></p>
                    </div>

                    <!-- Contraseña -->
                    <div class="field">
                        <label for="password">Contraseña</label>
                        <div class="control">
                            <span class="ico"><i data-lucide="lock" width="18" height="18"></i></span>
                            <input type="password" id="password" name="password" placeholder="Ingresa tu contraseña"
                                required autocomplete="current-password"
                                aria-describedby="password-error caps-warning">
                            <button type="button" id="toggle-password" class="toggle-pass"
                                aria-label="Mostrar contraseña" aria-pressed="false">
                                <span id="icon-eye"><i data-lucide="eye" width="18" height="18"></i></span>
                                <span id="icon-eye-off" class="hidden"><i data-lucide="eye-off" width="18"
                                        height="18"></i></span>
                            </button>
                        </div>
                        <p id="password-error" role="alert" class="field-error hidden"></p>
                        <p id="caps-warning" class="caps hidden">
                            <i data-lucide="alert-triangle" width="14" height="14"></i>
                            Bloq Mayús está activado.
                        </p>
                    </div>

                    <button type="submit" id="submit-btn" class="btn-primary">
                        <span id="btn-idle" class="inner flex">
                            <i data-lucide="log-in" width="18" height="18"></i>
                            Iniciar sesión
                        </span>
                        <span id="btn-loading" role="status" aria-live="polite" class="inner hidden">
                            <span class="spinner" aria-hidden="true"></span>
                            Verificando credenciales…
                        </span>
                    </button>

                    <p class="help"><a href="recuperar.php">¿Olvidaste tu contraseña?</a></p>
                </form>
            </section>
        </main>

        <!-- ═════════ Panel derecho: fotografía institucional ═════════ -->
        <aside class="panel-visual" aria-hidden="true">
            <img class="scene" src="assets/images/login.jpg" alt="" decoding="async">
            <img class="watermark-logo" src="assets/images/trasparet.png" alt="" decoding="async">
        </aside>
    </div>

    <script>
        (function() {
            'use strict';

            // ── Renderizar iconos Lucide (cargado con defer) ──────────────────────
            document.addEventListener('DOMContentLoaded', function() {
                if (window.lucide && typeof window.lucide.createIcons === 'function') {
                    window.lucide.createIcons();
                }
            });

            var form      = document.getElementById('login-form');
            var email     = document.getElementById('email');
            var password  = document.getElementById('password');
            var emailErr  = document.getElementById('email-error');
            var passErr   = document.getElementById('password-error');
            var capsWarn  = document.getElementById('caps-warning');
            var card      = document.getElementById('login-card');
            var submitBtn = document.getElementById('submit-btn');
            var btnIdle   = document.getElementById('btn-idle');
            var btnLoad   = document.getElementById('btn-loading');
            var EMAIL_RE  = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

            function setFieldError(input, errEl, message) {
                if (message) {
                    input.classList.add('input-invalid');
                    input.setAttribute('aria-invalid', 'true');
                    errEl.textContent = message;
                    errEl.classList.remove('hidden');
                } else {
                    input.classList.remove('input-invalid');
                    input.removeAttribute('aria-invalid');
                    errEl.classList.add('hidden');
                    errEl.textContent = '';
                }
            }

            function toggleBox(el, show) {
                el.classList.toggle('hidden', !show);
                el.classList.toggle('flex', show);
            }

            function validateEmail() {
                var value = email.value.trim();
                var msg = '';
                if (!value) {
                    msg = 'Ingresa tu correo institucional.';
                } else if (!EMAIL_RE.test(value)) {
                    msg = 'Ingresa un correo válido, por ejemplo nombre@unheval.edu.pe.';
                }
                setFieldError(email, emailErr, msg);
                return !msg;
            }

            function validatePassword() {
                var msg = password.value ? '' : 'Ingresa tu contraseña.';
                setFieldError(password, passErr, msg);
                return !msg;
            }

            function shakeCard() {
                card.classList.remove('shake');
                void card.offsetWidth; // reiniciar animación
                card.classList.add('shake');
            }

            function setLoading(on) {
                submitBtn.disabled = on;
                toggleBox(btnIdle, !on);
                toggleBox(btnLoad, on);
            }

            // ── Validación en vivo (al salir del campo, solo si ya se escribió) ──
            email.addEventListener('blur', function() {
                if (email.value.trim()) validateEmail();
            });
            email.addEventListener('input', function() {
                if (email.classList.contains('input-invalid')) validateEmail();
            });
            password.addEventListener('input', function() {
                if (password.classList.contains('input-invalid')) validatePassword();
            });

            // ── Bloq Mayús: avisar mientras se escribe la contraseña ─────────────
            function trackCaps(event) {
                if (typeof event.getModifierState !== 'function') return;
                toggleBox(capsWarn, event.getModifierState('CapsLock'));
            }
            password.addEventListener('keydown', trackCaps);
            password.addEventListener('keyup', trackCaps);
            password.addEventListener('blur', function() {
                toggleBox(capsWarn, false);
            });

            // ── Mostrar / ocultar contraseña ─────────────────────────────────────
            var toggleBtn = document.getElementById('toggle-password');
            var iconEye   = document.getElementById('icon-eye');
            var iconEyeOff = document.getElementById('icon-eye-off');
            toggleBtn.addEventListener('click', function() {
                var visible = password.type === 'text';
                password.type = visible ? 'password' : 'text';
                toggleBtn.setAttribute('aria-pressed', String(!visible));
                toggleBtn.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
                iconEye.classList.toggle('hidden', !visible);
                iconEyeOff.classList.toggle('hidden', visible);
                password.focus();
            });

            // ── Cerrar el mensaje del servidor ───────────────────────────────────
            var alertBox = document.getElementById('login-alert');
            var alertClose = document.getElementById('alert-close');
            if (alertClose) {
                alertClose.addEventListener('click', function() {
                    toggleBox(alertBox, false);
                    email.focus();
                });
            }

            // ── Envío: validar, animar error y bloquear doble clic ───────────────
            var submitting = false;
            var lockedOut = false;
            form.addEventListener('submit', function(event) {
                if (lockedOut) {
                    event.preventDefault();
                    return;
                }
                var okEmail = validateEmail();
                var okPass  = validatePassword();

                if (!okEmail || !okPass) {
                    event.preventDefault();
                    shakeCard();
                    (!okEmail ? email : password).focus();
                    return;
                }
                if (submitting) {
                    event.preventDefault();
                    return;
                }
                submitting = true;
                setLoading(true);
            });

            // Restaurar el botón si el navegador vuelve a la página (caché)
            window.addEventListener('pageshow', function() {
                submitting = false;
                if (!lockedOut) setLoading(false);
            });

            // ── Cuenta bloqueada: cuenta regresiva antes de reintentar ──────────
            var countdownEl = document.getElementById('lock-countdown');

            function fmtDuracion(seg) {
                var h = Math.floor(seg / 3600);
                var m = Math.floor((seg % 3600) / 60);
                var s = seg % 60;
                if (h > 0) {
                    return h + ' hora' + (h !== 1 ? 's' : '')
                        + (m > 0 ? ' ' + m + ' minuto' + (m !== 1 ? 's' : '') : '');
                }
                if (m > 0) {
                    return m + ' minuto' + (m !== 1 ? 's' : '')
                        + (s > 0 ? ' ' + s + ' segundo' + (s !== 1 ? 's' : '') : '');
                }
                return Math.max(1, s) + ' segundo' + (Math.max(1, s) !== 1 ? 's' : '');
            }

            if (countdownEl) {
                var remaining = parseInt(countdownEl.getAttribute('data-remaining'), 10) || 0;
                var tick = function() {
                    if (remaining <= 0) {
                        lockedOut = false;
                        submitBtn.disabled = false;
                        countdownEl.textContent = 'Ya puedes volver a intentarlo.';
                        countdownEl.classList.add('text-green-700');
                        return;
                    }
                    lockedOut = true;
                    submitBtn.disabled = true;
                    countdownEl.textContent = 'Puedes volver a intentarlo en ' + fmtDuracion(remaining) + '.';
                    remaining--;
                    window.setTimeout(tick, 1000);
                };
                tick();
            }

            // ── Estado inicial ───────────────────────────────────────────────────
            if (alertBox) {
                // El error del servidor espera a que termine la entrada del panel
                setTimeout(shakeCard, 650);
                if (email.value && !password.value) {
                    password.focus(); // solo falta reescribir la contraseña
                } else if (!email.value) {
                    email.focus();
                }
            } else if (!email.value) {
                email.focus();
            }

            // Limpiar el parámetro ?error= del historial sin recargar
            if (window.location.search.indexOf('error=') !== -1) {
                var url = new URL(window.location.href);
                url.searchParams.delete('error');
                window.history.replaceState({}, document.title, url.toString());
            }
        })();
    </script>
</body>

</html>