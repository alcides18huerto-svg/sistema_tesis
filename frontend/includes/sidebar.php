<?php
/**
 * Navegación del sistema — sidebar fijo (escritorio) y barra inferior (móvil).
 * ---------------------------------------------------------------------------
 * El menú se define una sola vez por rol; ambas vistas lo recorren.
 * El sidebar es `fixed`, así que nunca se desplaza con el contenido.
 */
$role         = $_SESSION['userSession']['role'] ?? 'ESTUDIANTE';
$current_page = basename($_SERVER['SCRIPT_NAME'] ?? '');
$prefix       = (isset($is_root) && $is_root) ? '' : '../';

$role_subtitle = [
    'ADMINISTRADOR' => 'Panel Administrativo',
    'SECRETARIA'    => 'Portal Secretaría',
    'JURADO'        => 'Portal del Jurado',
    'DOCENTE'       => 'Portal del Jurado',
    'ESTUDIANTE'    => 'Portal Estudiante',
][$role] ?? 'Sistema de Tesis';

/** Menú por rol: [ruta, icono, etiqueta]. */
$menus = [
    'ADMINISTRADOR' => [
        ['administrador/dashboard.php',      'layout-dashboard', 'Panel Central'],
        ['administrador/usuarios.php',       'users',            'Usuarios'],
        ['administrador/jurados.php',        'graduation-cap',   'Catálogo Jurados'],
        ['administrador/modelos-ia.php',     'sparkles',         'Modelos y Estructuras IA'],
        ['administrador/auditoria.php',      'shield-check',     'Logs de Auditoría'],
    ],
    'ESTUDIANTE' => [
        ['estudiante/dashboard.php',         'bar-chart-3',      'Mi Estado'],
        ['estudiante/etapa1-proyecto.php',   'file-text',        'Etapa 1: Proyecto'],
        ['estudiante/etapa2-borrador.php',   'copy',             'Etapa 2: Borrador'],
        ['estudiante/etapa3-sustentacion.php','award',           'Etapa 3: Sustentación'],
        ['estudiante/flujo-etapas.php',      'git-branch',       'Flujo de Etapas'],
        ['estudiante/seguimiento.php',       'search',           'Seguimiento'],
        ['estudiante/historial.php',         'history',          'Historial'],
        ['estudiante/expediente.php',        'file-plus-2',      'Solicitar Trámite'],
    ],
    'JURADO' => [
        ['jurado/flujo-etapas.php',          'git-branch',       'Flujo de Etapas'],
        ['jurado/listado.php',               'book-open',        'Tesis Asignadas'],
        ['jurado/detalle.php',               'file-text',        'Detalle de Tesis'],
        ['jurado/evaluacion.php',            'clipboard-check',  'Evaluaciones'],
    ],
    'DOCENTE' => [
        ['jurado/flujo-etapas.php',          'git-branch',       'Flujo de Etapas'],
        ['jurado/listado.php',               'book-open',        'Tesis Asignadas'],
        ['jurado/detalle.php',               'file-text',        'Detalle de Tesis'],
        ['jurado/evaluacion.php',            'clipboard-check',  'Evaluaciones'],
    ],
    'SECRETARIA' => [
        ['secretaria/dashboard.php',         'layout-grid',      'Panel de Control'],
        ['secretaria/flujo-etapas.php',      'git-branch',       'Flujo de Etapas'],
        ['secretaria/expedientes.php',       'folder',           'Expedientes'],
        ['secretaria/asignacion-jurado.php', 'scale',            'Asignar Jurados'],
        ['secretaria/subir-tesis.php',       'upload-cloud',     'Cargar Tesis'],
    ],
];
$items = $menus[$role] ?? [['dashboard/dashboard.php', 'layout-dashboard', 'Dashboard']];

/** Etiquetas cortas para la barra inferior móvil. */
$mobile_labels = [
    'Panel Central' => 'Panel',      'Usuarios' => 'Usuarios',
    'Catálogo Jurados' => 'Jurados',
    'Modelos y Estructuras IA' => 'Modelos IA',
    'Logs de Auditoría' => 'Logs',   'Mi Estado' => 'Estado',
    'Etapa 1: Proyecto' => 'Etapa 1',
    'Etapa 2: Borrador' => 'Etapa 2',
    'Etapa 3: Sustentación' => 'Etapa 3',
    'Seguimiento' => 'Seguim.',      'Solicitar Trámite' => 'Trámite',
    'Historial' => 'Historial',
    'Tesis Asignadas' => 'Tesis',    'Detalle de Tesis' => 'Detalle',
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
            flex items-center justify-around px-2 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]">
    <?php foreach ($items as [$file, $icon, $label]):
        $active = basename($file) === $current_page; ?>
        <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
           class="flex-1 flex flex-col items-center justify-center gap-0.5 py-1
                  text-[10px] font-semibold rounded-lg transition-colors
                  <?php echo $active
                        ? 'text-blue-600 bg-slate-100'
                        : 'text-slate-500 hover:text-slate-900'; ?>">
            <i data-lucide="<?php echo $icon; ?>" class="w-[18px] h-[18px]"></i>
            <span><?php echo htmlspecialchars($mobile_labels[$label] ?? $label); ?></span>
        </a>
    <?php endforeach; ?>
</nav>

<!-- ============================================================
     Sidebar — fijo. Nunca se desplaza: el scroll vive en <main>.
     ============================================================ -->
<aside class="hidden lg:flex fixed inset-y-0 left-0 z-50 w-64
              bg-white border-r border-slate-200 flex-col">

    <!-- Marca -->
    <div class="h-16 shrink-0 flex items-center gap-3 px-5
                border-b border-slate-100 bg-slate-50">
        <div class="w-8 h-8 rounded-lg bg-white border border-slate-200
                    flex items-center justify-center overflow-hidden shadow-sm shrink-0 p-0.5">
            <img src="<?php echo $prefix; ?>assets/fonts/logo.png" alt="UNHEVAL" class="w-full h-full object-contain">
        </div>
        <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 leading-none tracking-tight">UNHEVAL</p>
            <span class="eyebrow"><?php echo htmlspecialchars($role_subtitle); ?></span>
        </div>
    </div>

    <!-- Navegación -->
    <nav class="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
        <p class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
            Navegación
        </p>
        <?php foreach ($items as [$file, $icon, $label]):
            $active = basename($file) === $current_page; ?>
            <a href="<?php echo htmlspecialchars(nav_url($file)); ?>"
               class="nav-item <?php echo $active ? 'nav-item-active' : ''; ?>">
                <i data-lucide="<?php echo $icon; ?>" class="w-4 h-4 shrink-0"></i>
                <span class="truncate"><?php echo htmlspecialchars($label); ?></span>
            </a>
        <?php endforeach; ?>
    </nav>
</aside>
