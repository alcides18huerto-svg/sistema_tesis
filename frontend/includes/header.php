<?php
/**
 * Cabecera global del Sistema de Tesis — UNHEVAL
 * ----------------------------------------------
 * Carga Tailwind compilado (assets/css/app.css) e inyecta la sesión PHP
 * como meta tag para el cliente JS (identidad, SIN token JWT).
 *
 * Control de acceso por ROL a nivel de servidor: cada módulo/folder tiene
 * una lista de roles permitidos. El token JWT nunca viaja en el HTML.
 */
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    if (PHP_VERSION_ID >= 70300) {
        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        ]);
    }
    session_start();
}

// ── Cabeceras de seguridad (defensa en profundidad) ─────────────────────────
if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'self' blob:; base-uri 'self'; frame-ancestors 'none'");
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    }
}

// ?? Detecci?n de p?gina p?blica: usa SCRIPT_NAME (nunca PATH_INFO/PHP_SELF) ??
$current_file   = basename($_SERVER['SCRIPT_NAME'] ?? '');
$public_pages   = ['index.php', 'login.php'];
$is_public_page = in_array($current_file, $public_pages, true);

if (!isset($_SESSION['userSession']) && !$is_public_page) {
    $redirect_path = (isset($is_root) && $is_root) ? 'index.php' : '../index.php';
    header("Location: $redirect_path");
    exit();
}

// Normaliza sesiones heredadas (p. ej. rol/ruta antigua "estudiante" -> "tesista")
// para evitar bucles de redirecci?n tras actualizaciones del sistema.
if (isset($_SESSION['userSession']) && is_array($_SESSION['userSession'])) {
    $session_role = strtoupper(trim((string)($_SESSION['userSession']['role'] ?? '')));
    if ($session_role === 'ESTUDIANTE' || $session_role === 'STUDENT') {
        $session_role = 'TESISTA';
    }
    if ($session_role === 'ADMIN') {
        $session_role = 'ADMINISTRADOR';
    }
    if ($session_role === 'DOCENTE' || $session_role === 'TEACHER') {
        $session_role = 'JURADO';
    }
    if ($session_role !== '') {
        $_SESSION['userSession']['role'] = $session_role;
    }

    $default_redirects = [
        'ADMINISTRADOR' => 'administrador/supervision.php',
        'SECRETARIA'    => 'secretaria/dashboard.php',
        'JURADO'        => 'jurado/listado.php',
        'TESISTA'       => 'tesista/dashboard.php',
    ];
    $session_redirect = isset($_SESSION['userSession']['redirect']) ? (string) $_SESSION['userSession']['redirect'] : '';
    $session_redirect = str_replace('\\', '/', $session_redirect);
    $session_redirect = str_replace('frontend/estudiante/', 'frontend/tesista/', $session_redirect);
    $session_redirect = str_replace('estudiante/', 'tesista/', $session_redirect);
    $session_redirect = ltrim($session_redirect, '/');

    if ($session_redirect === '' || preg_match('#^https?://#i', $session_redirect)
        || $session_redirect === 'index.php' || $session_redirect === 'login.php'
        || strpos($session_redirect, '..') !== false) {
        $session_redirect = $default_redirects[$session_role] ?? 'tesista/dashboard.php';
    }

    $_SESSION['userSession']['redirect'] = $session_redirect;
}

// ── Autorización por rol según el módulo (evita abrir páginas de otros roles) ──
$script_path = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? ($_SERVER['PHP_SELF'] ?? ''));
$segmentos   = explode('/', trim($script_path, '/'));
$modulo      = '';
$en_frontend = false;
foreach ($segmentos as $seg) {
    if ($seg === 'frontend') { $en_frontend = true; continue; }
    if ($en_frontend) { $modulo = $seg; break; }
}

$roles_por_modulo = [
    'administrador' => ['ADMINISTRADOR'],
    'secretaria'    => ['SECRETARIA', 'ADMINISTRADOR'],
    'jurado'        => ['JURADO', 'SECRETARIA', 'ADMINISTRADOR'],
    'tesista'       => ['TESISTA'],
    'reportes'      => ['ADMINISTRADOR', 'SECRETARIA'],
    // Módulos institucionales: contienen designación de jurados, actas e IA.
    'posgrado'      => ['SECRETARIA', 'ADMINISTRADOR'],
    'ia'            => ['ADMINISTRADOR', 'SECRETARIA', 'JURADO'],
    // El detalle de tesis se valida por recurso en el backend (anti-IDOR).
    'tesis'         => null,
    'dashboard'     => null,
];

if (isset($_SESSION['userSession']) && isset($roles_por_modulo[$modulo]) && is_array($roles_por_modulo[$modulo])) {
    $user_role = $_SESSION['userSession']['role'] ?? '';
    if (!in_array($user_role, $roles_por_modulo[$modulo], true)) {
        $default_redirects = [
            'ADMINISTRADOR' => 'administrador/supervision.php',
            'SECRETARIA'    => 'secretaria/dashboard.php',
            'JURADO'        => 'jurado/listado.php',
            'TESISTA'       => 'tesista/dashboard.php',
        ];
        $destino = $_SESSION['userSession']['redirect'] ?? ($default_redirects[$user_role] ?? 'index.php');
        $destino_path = parse_url((string) $destino, PHP_URL_PATH) ?: (string) $destino;
        $destino_norm = str_replace('\\', '/', ltrim($destino_path, '/'));
        $destino_norm = ltrim($destino_norm, '/');

        $destino_modulo = '';
        if (preg_match('#(?:^|/)frontend/([^/]+)/#', '/' . $destino_norm . '/', $m)) {
            $destino_modulo = $m[1];
        } elseif (preg_match('#^([^/]+)/#', $destino_norm, $m)) {
            $destino_modulo = $m[1];
        }

        $destino_permitido = true;
        if ($destino_modulo !== '' && isset($roles_por_modulo[$destino_modulo]) && is_array($roles_por_modulo[$destino_modulo])) {
            $destino_permitido = in_array($user_role, $roles_por_modulo[$destino_modulo], true);
        }

        $basename_dest = strtolower(basename($destino_norm));
        $destino_es_login = in_array($basename_dest, ['index.php', 'login.php', 'recuperar.php', 'logout.php'], true);
        $ya_denegado = isset($_GET['error']) && $_GET['error'] === 'acceso_denegado';
        $bucle_probable = $ya_denegado
            || ($destino_modulo !== '' && $destino_modulo === $modulo)
            || !$destino_permitido
            || $destino_es_login
            || $destino_norm === '';

        if ($bucle_probable) {
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $params['path'] ?? '/', $params['domain'] ?? '', $params['secure'] ?? false, $params['httponly'] ?? true);
            }
            session_destroy();
            session_start();
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
            $login_path = (isset($is_root) && $is_root) ? 'index.php' : '../index.php';
            header("Location: {$login_path}?error=acceso_denegado");
            exit();
        }

        http_response_code(403);
        header("Location: " . (isset($is_root) && $is_root ? '' : '../') . $destino_norm . '?error=acceso_denegado');
        exit();
    }
}

// Prefijo relativo a la raíz del frontend.
$asset_prefix = (isset($is_root) && $is_root) ? '' : '../';

// Cache-busting automático al recompilar Tailwind.
$css_version = @filemtime(__DIR__ . '/../assets/css/app.css') ?: time();

/* --------------------------------------------------------------------------
   Título de la pestaña del navegador.
   Formato unificado:  "<Página> — <Módulo> | UNHEVAL"
   - Se limpian sufijos de marca repetidos ("- UNHEVAL") del $page_title.
   - Si $page_title coincide con $module_name no se duplica el segmento.
   -------------------------------------------------------------------------- */
$brand = 'UNHEVAL - Sistema de Tesis';

$clean = static function ($value) {
    $value = trim((string) ($value ?? ''));
    if ($value === '') {
        return '';
    }
    // Quita variantes de marca ya incluidas para no repetirlas en el título.
    $value = preg_replace('/\s*[-–—|]\s*(UNHEVAL|Sistema de Tesis).*$/iu', '', $value);
    return trim((string) $value);
};

$tab_page   = $clean($page_title   ?? '');
$tab_module = $clean($module_name  ?? '');

$tab_segments = [];
if ($tab_page !== '') {
    $tab_segments[] = $tab_page;
}
if ($tab_module !== '' && strcasecmp($tab_module, $tab_page) !== 0) {
    $tab_segments[] = $tab_module;
}
$tab_title = $tab_segments
    ? htmlspecialchars(implode(' — ', $tab_segments)) . ' | UNHEVAL'
    : htmlspecialchars($brand);
?>
<!DOCTYPE html>
<html lang="es" class="h-full">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <title><?php echo $tab_title; ?></title>
    <link rel="icon" type="image/png" href="<?php echo $asset_prefix; ?>assets/fonts/logo.png">
    <meta name="theme-color" content="#14532d">
    <meta name="description" content="<?php echo htmlspecialchars($module_name ?? 'Sistema de Tesis'); ?> — Universidad Nacional Hermilio Valdizán.">
    <meta name="csrf-token" content="<?php echo htmlspecialchars($_SESSION['csrf_token'] ?? '', ENT_QUOTES, 'UTF-8'); ?>">
    <?php if (isset($_SESSION['userSession'])): ?>
    <meta name="user-session" content="<?php echo urlencode(json_encode([
        'email'   => $_SESSION['userSession']['email']   ?? '',
        'role'    => $_SESSION['userSession']['role']    ?? '',
        'name'    => $_SESSION['userSession']['name']    ?? '',
        'user_id' => $_SESSION['userSession']['user_id'] ?? null,
        'redirect'=> $_SESSION['userSession']['redirect'] ?? '',
        'is_demo' => false,
    ])); ?>">
    <?php endif; ?>

    <!-- Tipografía institucional local -->
    <link rel="stylesheet" href="<?php echo $asset_prefix; ?>assets/vendor/inter/inter.css?v=<?php echo @filemtime(__DIR__ . '/../assets/vendor/inter/inter.css') ?: 1; ?>">

    <!-- Tailwind compilado (no CDN) -->
    <link rel="stylesheet" href="<?php echo $asset_prefix; ?>assets/css/app.css?v=<?php echo $css_version; ?>">

    <!-- Iconografía local -->
    <script src="<?php echo $asset_prefix; ?>assets/vendor/lucide/lucide.min.js?v=<?php echo @filemtime(__DIR__ . '/../assets/vendor/lucide/lucide.min.js') ?: 1; ?>" defer></script>
</head>
<body class="h-full text-slate-800 font-sans antialiased">