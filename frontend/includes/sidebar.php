<?php
/**
 * Navegación del sistema — sidebar fijo (escritorio) y barra inferior (móvil).
 * ---------------------------------------------------------------------------
 * El menú se define una sola vez por rol; ambas vistas lo recorren.
 * El sidebar es `fixed`, así que nunca se desplaza con el contenido.
 */
$role         = $_SESSION['userSession']['role'] ?? 'TESISTA';
$current_page     = basename($_SERVER['SCRIPT_NAME'] ?? '');
$current_query    = (string)($_SERVER['QUERY_STRING'] ?? '');
$current_page_key = $current_page . ($current_query !== '' ? '?' . $current_query : '');
$prefix       = (isset($is_root) && $is_root) ? '' : '../';

$role_subtitle = [
    'ADMINISTRADOR' => 'Panel Administrativo',
    'SECRETARIA'    => 'Portal Secretaría',
    'JURADO'        => 'Portal del Jurado',
    'TESISTA'       => 'Portal Tesista',
][$role] ?? 'Sistema de Tesis';

/**
 * ÚNICA FUENTE DE VERDAD DE LA NAVEGACIÓN.
 * Formato: [ruta, icono, etiqueta, grupo].
 *
 * Regla de arquitectura: el sidebar es el único menú global. Las "rutas"
 * laterales y los stepper internos sólo informan del progreso; no duplican
 * enlaces. El orden de cada grupo respeta el manual de procedimientos:
 * registro → designación → dictamen → seguimiento → sustentación → cierre.
 */
$menus = [
    'ADMINISTRADOR' => [
        ['administrador/dashboard.php',      'layout-dashboard', 'Panel Central',       'Gestión'],
        ['administrador/supervision.php',    'activity',         'Supervisión Global',  'Gestión'],
        ['administrador/usuarios.php',       'users',            'Usuarios',            'Gestión'],
        ['administrador/feriados.php',       'calendar-days',    'Feriados y Plazos',   'Procedimiento'],
        ['ia/dashboard.php',                 'sparkles',         'Inteligencia Artificial', 'Sistema'],
        ['reportes/reportes.php',            'file-bar-chart',   'Reportes',            'Sistema'],
        ['administrador/auditoria.php',      'shield-check',     'Logs de Auditoría',   'Sistema'],
    ],
    'TESISTA' => [
        ['tesista/dashboard.php',           'layout-dashboard', 'Mi expediente',   'Expediente'],
        ['tesista/etapa1-proyecto.php',     'file-text',        '1. Proyecto',     'Procedimiento'],
        ['tesista/etapa2-borrador.php',     'copy',             '2. Borrador',     'Procedimiento'],
        ['tesista/etapa3-sustentacion.php', 'award',            '3. Sustentación', 'Procedimiento'],
        ['tesista/mensajes.php',            'message-square',   'Mensajes',        'Comunicación'],
    ],
    'JURADO' => [
        ['jurado/listado.php',      'inbox',           '1. Tesis Asignadas',      'Evaluación'],
        ['jurado/evaluacion.php',   'clipboard-check', '2. Revisión y Dictamen',  'Evaluación'],
        ['jurado/flujo-etapas.php', 'calendar-clock',  '3. Sustentaciones',       'Evaluación'],
        ['ia/dashboard.php',        'sparkles',        'Inteligencia Artificial', 'Apoyo'],
    ],
    'SECRETARIA' => [
        ['secretaria/dashboard.php',         'layout-grid',   'Panel de Control',          'Panel'],
        ['secretaria/expedientes.php',       'folder',        '1. Expedientes',            'Procedimiento'],
        ['secretaria/asignacion-jurado.php', 'scale',         '2. Asignar Jurados',        'Procedimiento'],
        ['secretaria/flujo-etapas.php',      'git-branch',    '3. Flujo y Visto Bueno',    'Procedimiento'],
        ['secretaria/agenda.php',            'calendar-range','4. Sustentaciones',         'Procedimiento'],
        ['reportes/reportes.php',            'file-bar-chart','Reportes',                  'Sistema'],
        ['ia/dashboard.php',                 'sparkles',      'Inteligencia Artificial',    'Apoyo'],
    ],
];
$items = $menus[$role] ?? [['dashboard/dashboard.php', 'layout-dashboard', 'Dashboard', 'Panel']];

/** Etiquetas cortas para la barra inferior móvil. */
$mobile_labels = [
    'Panel Central' => 'Panel',          'Usuarios' => 'Usuarios',
    'Supervisión Global' => 'Supervis.', 'Feriados y Plazos' => 'Feriados',
    'Configuración IA' => 'Config. IA',  'Logs de Auditoría' => 'Logs',
    'Mi expediente' => 'Expediente',
    '1. Proyecto' => 'Proyecto',         '2. Borrador' => 'Borrador',
    '3. Sustentación' => 'Sustent.',     'Mensajes' => 'Mensajes',
    '1. Tesis Asignadas' => 'Tesis',     '2. Revisión y Dictamen' => 'Dictamen',
    '3. Sustentaciones' => 'Sustent.',
    'Panel de Control' => 'Panel',       '1. Expedientes' => 'Exped.',
    '2. Asignar Jurados' => 'Jurados',   '3. Flujo y Visto Bueno' => 'Flujo',
    '4. Sustentaciones' => 'Agenda',     'Dashboard' => 'Inicio',
    'Reportes' => 'Reportes',       'Inteligencia Artificial' => 'IA',
];

/**
 * Convierte una ruta del menú en URL válida desde la página actual.
 * Las rutas de $menus son relativas a la raíz de /frontend/.
 * Se calcula el prefijo con la profundidad real del script para que nunca
 * se duplique el módulo (p. ej. secretaria/secretaria/expedientes.php).
 */
function nav_url($file) {
    $script_dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
    $pos = strrpos($script_dir, '/frontend');
    $frontend_root = $pos === false ? '' : substr($script_dir, 0, $pos + strlen('/frontend/'));
    return rtrim($frontend_root, '/') . '/' . ltrim($file, '/');
}

?>

<!-- ============================================================
     Barra inferior — solo móvil. En escritorio el sidebar la sustituye.
     `lg:hidden` es esencial: sin él tapa los botones de las tablas.
     ============================================================ -->
<nav class="lg:hidden fixed bottom-0 inset-x-0 z-50 h-16
            bg-white border-t border-slate-200
            flex items-center justify-start gap-1 overflow-x-auto px-2 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]">
    <?php foreach ($items as [$file, $icon, $label]):
        $_parts = explode('?', $file, 2);
        $_file_key = basename($_parts[0]) . (isset($_parts[1]) ? '?' . $_parts[1] : '');
        $active = strpos($file, '?') !== false
            ? ($_file_key === $current_page_key)
            : (basename($file) === $current_page); ?>
        <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
           class="shrink-0 min-w-[3.5rem] flex flex-col items-center justify-center gap-0.5 py-1
                  text-[10px] font-semibold rounded-lg transition-colors
                  <?php echo $active
                        ? 'text-[#14532d] bg-[#f0fdf4]'
                        : 'text-slate-500 hover:text-slate-900'; ?>">
            <i data-lucide="<?php echo $icon; ?>" class="w-[18px] h-[18px]"></i>
            <span><?php echo htmlspecialchars($mobile_labels[$label] ?? $label); ?></span>
        </a>
    <?php endforeach; ?>
</nav>

<!-- ============================================================
     Sidebar — fijo. Nunca se desplaza: el scroll vive en <main>.
     ============================================================ -->
<aside class="sidebar-unheval hidden lg:flex fixed inset-y-0 left-0 z-50 w-64 flex-col text-white border-r border-[#166534]">

    <!-- Marca -->
    <div class="h-16 shrink-0 flex items-center gap-3 px-5 border-b border-[#166534] bg-[#14532d]">
        <div class="w-8 h-8 rounded-lg bg-white border border-white/30 flex items-center justify-center overflow-hidden shadow-sm shrink-0 p-0.5">
            <img src="<?php echo $prefix; ?>assets/fonts/logo.png" alt="UNHEVAL" class="w-full h-full object-contain">
        </div>
        <div class="min-w-0">
            <p class="text-sm font-bold text-white leading-none tracking-tight">UNHEVAL</p>
            <span class="eyebrow text-white/70"><?php echo htmlspecialchars($role_subtitle); ?></span>
        </div>
    </div>

    <!-- Navegación -->
    <nav class="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
        <p class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/60">
            Navegación
        </p>
        <?php $last_group = null; ?>
        <?php foreach ($items as [$file, $icon, $label, $group]):
            $_parts = explode('?', $file, 2);
            $_file_key = basename($_parts[0]) . (isset($_parts[1]) ? '?' . $_parts[1] : '');
            $active = strpos($file, '?') !== false
                ? ($_file_key === $current_page_key)
                : (basename($file) === $current_page);
            if ($group !== $last_group): ?>
                <p class="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/50">
                    <?php echo htmlspecialchars($group); ?>
                </p>
            <?php $last_group = $group; endif; ?>
            <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
               class="nav-item <?php echo $active ? 'nav-item-active' : ''; ?>">
                <i data-lucide="<?php echo $icon; ?>" class="w-4 h-4 shrink-0"></i>
                <span class="truncate"><?php echo htmlspecialchars($label); ?></span>
            </a>
        <?php endforeach; ?>
    </nav>
</aside>
