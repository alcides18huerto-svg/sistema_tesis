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
        ]);
    }
    session_start();
}

// ── Detección de página pública: usa SCRIPT_NAME (nunca PATH_INFO/PHP_SELF) ──
$current_file   = basename($_SERVER['SCRIPT_NAME'] ?? '');
$public_pages   = ['index.php', 'login.php'];
$is_public_page = in_array($current_file, $public_pages, true);

if (!isset($_SESSION['userSession']) && !$is_public_page) {
    $redirect_path = (isset($is_root) && $is_root) ? 'index.php' : '../index.php';
    header("Location: $redirect_path");
    exit();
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
    'jurado'        => ['DOCENTE', 'SECRETARIA', 'ADMINISTRADOR'],
    'estudiante'    => ['ESTUDIANTE'],
    'reportes'      => ['ADMINISTRADOR', 'SECRETARIA'],
    'tesis'         => null,   // cualquier usuario autenticado
    'dashboard'     => null,   // cualquier usuario autenticado
    'ia'            => null,   // cualquier usuario autenticado
];

if (isset($_SESSION['userSession']) && isset($roles_por_modulo[$modulo]) && is_array($roles_por_modulo[$modulo])) {
    $user_role = $_SESSION['userSession']['role'] ?? '';
    if (!in_array($user_role, $roles_por_modulo[$modulo], true)) {
        http_response_code(403);
        $destino = $_SESSION['userSession']['redirect'] ?? 'index.php';
        header("Location: " . (isset($is_root) && $is_root ? '' : '../') . $destino . '?error=acceso_denegado');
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
    <meta name="theme-color" content="#2563eb">
    <meta name="description" content="<?php echo htmlspecialchars($module_name ?? 'Sistema de Tesis'); ?> — Universidad Nacional Hermilio Valdizán.">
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