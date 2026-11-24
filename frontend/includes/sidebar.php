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

/** Menú por rol: [ruta, icono, etiqueta]. */
$menus = [
    'ADMINISTRADOR' => [
        ['administrador/dashboard.php',      'layout-dashboard', 'Panel Central'],
        ['administrador/supervision.php',    'activity',         'Supervisión Global'],
        ['administrador/usuarios.php',       'users',            'Usuarios'],
        ['administrador/feriados.php',       'calendar-days',    'Feriados y Plazos'],
        ['administrador/modelos-ia.php',     'sparkles',         'Configuración IA'],
        ['administrador/auditoria.php',      'shield-check',     'Logs de Auditoría'],
    ],
    'TESISTA' => [
        // Solo 4 entradas: las 3 etapas y Mensajes.
        // Los procesos de seguimiento y los mensajes también viven dentro de cada etapa.
        ['tesista/etapa1-proyecto.php',    'file-text',       'Etapa 1: Proyecto'],
        ['tesista/etapa2-borrador.php',    'copy',            'Etapa 2: Borrador'],
        ['tesista/etapa3-sustentacion.php','award',           'Etapa 3: Sustentación'],
        ['tesista/mensajes.php',           'message-square',  'Mensajes'],
    ],
    'JURADO' => [
        ['jurado/dashboard.php',                   'layout-dashboard', 'Dashboard'],
        ['jurado/listado.php',                     'book-open',        'Mis tesis asignadas'],
        ['jurado/listado.php?stage=PROYECTO',      'file-text',        'Etapa 1: Proyectos'],
        ['jurado/listado.php?stage=BORRADOR',      'copy',             'Etapa 2: Borradores'],
        ['jurado/listado.php?stage=SUSTENTACION',  'presentation',     'Etapa 3: Sustentaciones'],
        ['jurado/listado.php?view=documentos',     'file-search',      'Documentos por revisar'],
        ['jurado/listado.php?view=observaciones',  'message-square',   'Mis observaciones'],
        ['jurado/listado.php?view=dictamenes',     'clipboard-check',  'Mis dictámenes'],
        ['jurado/listado.php?view=subsanaciones',  'refresh-cw',       'Subsanaciones pendientes'],
        ['jurado/listado.php?view=cronograma',     'calendar',         'Cronograma'],
        ['jurado/listado.php?view=historial',      'history',          'Historial de evaluaciones'],
        ['jurado/listado.php?view=notificaciones', 'bell',             'Notificaciones'],
        ['jurado/listado.php?view=perfil',         'user',             'Mi perfil'],
    ],
    'SECRETARIA' => [
        ['secretaria/dashboard.php',         'layout-grid',      'Panel de Control'],
        ['secretaria/flujo-etapas.php',      'git-branch',       'Flujo de Etapas'],
        ['secretaria/expedientes.php',       'folder',           'Expedientes'],
        ['secretaria/agenda.php',            'calendar-range',   'Agenda de Sustentaciones'],
        ['secretaria/asignacion-jurado.php', 'scale',            'Asignar Jurados'],
        ['secretaria/subir-tesis.php',       'upload-cloud',     'Cargar Tesis'],
    ],
];
$items = $menus[$role] ?? [['dashboard/dashboard.php', 'layout-dashboard', 'Dashboard']];

/** Etiquetas cortas para la barra inferior móvil. */
$mobile_labels = [
    'Panel Central' => 'Panel',      'Usuarios' => 'Usuarios',
    'Supervisión Global' => 'Supervis.',
    'Feriados y Plazos' => 'Feriados',
    'Configuración IA' => 'Config. IA',
    'Logs de Auditoría' => 'Logs',   'Mi Estado' => 'Estado',
    'Etapa 1: Proyecto' => 'Etapa 1',
    'Etapa 2: Borrador' => 'Etapa 2',
    'Etapa 3: Sustentación' => 'Etapa 3',
    'Mensajes' => 'Mensajes',
    'Seguimiento' => 'Seguim.',      'Solicitar Trámite' => 'Trámite',
    'Historial' => 'Historial',
    'Mis tesis asignadas' => 'Tesis', 'Dashboard' => 'Inicio',
    'Etapa 1: Proyectos' => 'Proy.', 'Etapa 2: Borradores' => 'Borr.',
    'Etapa 3: Sustentaciones' => 'Sust.', 'Documentos por revisar' => 'Docs.',
    'Mis observaciones' => 'Obs.', 'Mis dictámenes' => 'Dict.',
    'Subsanaciones pendientes' => 'Subs.', 'Cronograma' => 'Crono.',
    'Historial de evaluaciones' => 'Hist.', 'Notificaciones' => 'Avisos',
    'Mi perfil' => 'Perfil', 'Detalle de Tesis' => 'Detalle',
    'Evaluaciones' => 'Evaluar',     'Panel de Control' => 'Panel',
    'Expedientes' => 'Exped.',       'Asignar Jurados' => 'Jurados',
    'Cargar Tesis' => 'Cargar',      'Dashboard' => 'Inicio',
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
        $active = strpos($file, '?') !== false
            ? ($file === $current_page_key)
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
        <?php foreach ($items as [$file, $icon, $label]):
            $active = strpos($file, '?') !== false
                ? ($file === $current_page_key)
                : (basename($file) === $current_page); ?>
            <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
               class="nav-item <?php echo $active ? 'nav-item-active' : ''; ?>">
                <i data-lucide="<?php echo $icon; ?>" class="w-4 h-4 shrink-0"></i>
                <span class="truncate"><?php echo htmlspecialchars($label); ?></span>
            </a>
        <?php endforeach; ?>
    </nav>
</aside>
