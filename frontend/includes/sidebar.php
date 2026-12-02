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

/**
 * ÚNICA FUENTE DE VERDAD DE LA NAVEGACIÓN.
 * Formato: [ruta, icono, etiqueta]. Sin rótulos de grupo: el menú es plano.
 * El orden respeta el procedimiento: registro → designación → dictamen → cierre.
 */
$menus = [
    'ADMINISTRADOR' => [
        ['administrador/supervision.php',    'activity',           'Supervisión Global'],
        ['administrador/usuarios.php',       'users',              'Usuarios'],
        ['administrador/feriados.php',       'calendar-days',      'Feriados y Plazos'],
        ['administrador/accesitarios.php',   'users',              'Accesitarios'],
        ['administrador/asistente-ia.php',   'sliders-horizontal', 'Configuración IA'],
        ['administrador/auditoria.php',      'shield-check',       'Logs de Auditoría'],
    ],
    'TESISTA' => [
        ['tesista/etapa1-proyecto.php',     'file-text',        '1. Proyecto'],
        ['tesista/etapa2-borrador.php',     'copy',             '2. Borrador'],
        ['tesista/etapa3-sustentacion.php', 'award',            '3. Sustentación'],
        ['tesista/mensajes.php',            'message-square',   'Mensajes'],
    ],
    'JURADO' => [
        ['jurado/listado.php',      'inbox',           '1. Tesis Asignadas'],
        ['jurado/evaluacion.php',   'clipboard-check', '2. Revisión y Dictamen'],
        ['jurado/mensajes.php',     'message-square',   '3. Mensajes'],
    ],
    'SECRETARIA' => [
        ['secretaria/dashboard.php',         'layout-grid',    'Panel de Control'],
        ['secretaria/expedientes.php',       'folder',         '1. Expedientes'],
        ['secretaria/asignacion-jurado.php', 'scale',          '2. Asignar Jurados'],
        ['secretaria/subsanacion.php',       'file-warning',   '3. Subsanación'],
        ['secretaria/agenda.php',            'calendar-range', '4. Sustentaciones'],
        ['secretaria/mensajes.php',          'message-square', '5. Mensajes'],
    ],
];
$items = $menus[$role] ?? [['dashboard/dashboard.php', 'layout-dashboard', 'Dashboard']];

/** Etiquetas cortas para la barra inferior móvil. */
$mobile_labels = [
    'Usuarios' => 'Usuarios',
    'Supervisión Global' => 'Supervis.', 'Feriados y Plazos' => 'Feriados',
    'Configuración IA' => 'Config. IA',  'Logs de Auditoría' => 'Logs',
    '1. Proyecto' => 'Proyecto',         '2. Borrador' => 'Borrador',
    '3. Sustentación' => 'Sustent.',     'Mensajes' => 'Mensajes',
    '1. Tesis Asignadas' => 'Tesis',     '2. Revisión y Dictamen' => 'Dictamen',
    '3. Sustentaciones' => 'Sustent.',       '3. Mensajes' => 'Mensajes',
    'Panel de Control' => 'Panel',       '1. Expedientes' => 'Exped.',
    '2. Asignar Jurados' => 'Jurados',   '3. Subsanación' => 'Subsanar',
    '4. Sustentaciones' => 'Agenda',     '5. Mensajes' => 'Mensajes',
    'Dashboard' => 'Inicio',
    'Reportes' => 'Reportes',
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
<nav class="bottom-nav-unheval <?php echo $role === 'TESISTA' ? 'tesista-bottom-nav' : ''; ?> lg:hidden fixed bottom-0 inset-x-0 z-50 h-16
             bg-white border-t border-slate-200
            items-center gap-1 overflow-x-auto px-2 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
     style="--nav-count: <?php echo count($items); ?>">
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
<aside class="sidebar-unheval <?php echo $role === 'TESISTA' ? 'tesista-sidebar' : ''; ?> hidden lg:flex fixed inset-y-0 left-0 z-50 w-64 flex-col text-white border-r border-[#166534]">

    <!-- Marca -->
    <div class="h-16 shrink-0 flex items-center gap-3 px-5 border-b border-[#166534] bg-[#14532d]">
        <div class="w-8 h-8 rounded-lg bg-white border border-white/30 flex items-center justify-center overflow-hidden shadow-sm shrink-0 p-0.5">
            <img src="<?php echo $prefix; ?>assets/fonts/logo.png" alt="UNHEVAL" class="w-full h-full object-contain">
        </div>
        <div class="min-w-0">
            <p class="text-sm font-bold text-white leading-none tracking-tight">UNHEVAL</p>
        </div>
    </div>

    <!-- Navegación -->
    <nav class="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
        <?php foreach ($items as [$file, $icon, $label]):
            $_parts = explode('?', $file, 2);
            $_file_key = basename($_parts[0]) . (isset($_parts[1]) ? '?' . $_parts[1] : '');
            $active = strpos($file, '?') !== false
                ? ($_file_key === $current_page_key)
                : (basename($file) === $current_page); ?>
            <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
               class="nav-item <?php echo $active ? 'nav-item-active' : ''; ?>">
                <i data-lucide="<?php echo $icon; ?>" class="w-4 h-4 shrink-0"></i>
                <span class="truncate"><?php echo htmlspecialchars($label); ?></span>
            </a>
        <?php endforeach; ?>
    </nav>
</aside>
