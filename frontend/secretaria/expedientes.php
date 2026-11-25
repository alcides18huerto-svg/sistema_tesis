<?php
$page_title  = "Gestión de Expedientes";
$module_name = "Gestión de Expedientes";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado + herramientas -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Mesa de partes</p>
                    <h1 class="page-title">Todos los expedientes</h1>
                    <p class="page-subtitle">
                        Expedientes oficiales registrados y en proceso normativo.
                    </p>
                </div>
                <a href="subir-tesis.php" class="btn btn-primary shrink-0">
                    <i data-lucide="plus-circle" width="16" height="16"></i>
                    <span>Subir tesis oficial</span>
                </a>
            </div>

            <!-- Tabla con filtros -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="folder" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Expedientes
                        <span class="badge badge-neutral" id="expedientesCount">0</span>
                    </div>

                    <div class="row gap-2 row-wrap">
                        <input type="search" id="expSearch" class="input"
                               placeholder="Buscar por ID institucional, nombre, código o título…"
                               style="min-width:15rem" aria-label="Buscar expedientes">
                        <select id="expStatusFilter" class="select" style="width:auto" aria-label="Filtrar por estado">
                            <option value="">Todos los estados</option>
                            <option value="REGISTRADO">Registrado</option>
                            <option value="EN_REVISION">En revisión</option>
                            <option value="OBSERVADO">Observado</option>
                            <option value="APROBADO">Aprobado</option>
                            <option value="RECHAZADO">Rechazado</option>
                        </select>
                        <button type="button" id="expReloadBtn" class="btn btn-outline btn-sm"
                                onclick="loadExpedientes()" title="Volver a cargar los expedientes">
                            <i data-lucide="refresh-cw" width="14" height="14"></i>
                            <span>Actualizar</span>
                        </button>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="table is-compact">
                        <thead>
                            <tr>
                                <th>Expediente</th>
                                <th>Tesista</th>
                                <th>Título</th>
                                <th>Etapa</th>
                                <th>Estado</th>
                                <th class="sla-th" onclick="expSortSla()" title="Ordenar por urgencia del semáforo de 15 días hábiles">Semáforo 15 días <span id="slaSortArrow" style="margin-left:.4rem">▲</span></th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="expedientesList">
                            <tr>
                                <td colspan="7" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando expedientes…
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <!-- Barra de paginación + mensaje de rango -->
                    <div id="expedientePagination" class="mt-2"></div>
                </div>
            </section>

            <!-- Mensajería con los tesistas -->
            <div id="mensajeriaRoot"></div>

        </div>
    </main>
</div>

<!-- Modal: jurados asignados (al hacer clic en estado "En revisión") -->
<div id="expJuradosModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="expJuradosModalTitle">
    <div class="absolute inset-0" onclick="closeExpedienteJuradosModal()" aria-hidden="true"></div>
    <div class="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
            <div class="section-title min-w-0">
                <i data-lucide="users" width="17" height="17" style="color:var(--c-slate-500)"></i>
                <span id="expJuradosModalTitle">Jurados asignados al expediente</span>
                <span class="badge badge-neutral" id="expJuradosModalCount">0</span>
            </div>
            <button type="button" class="btn btn-outline btn-icon btn-sm shrink-0" onclick="closeExpedienteJuradosModal()" aria-label="Cerrar">
                <i data-lucide="x" width="16" height="16"></i>
            </button>
        </div>
        <div id="expJuradosModalBody" class="p-5 overflow-y-auto">
            <p class="text-muted text-center" style="padding:1rem"><span class="spinner"></span> Cargando jurados…</p>
        </div>
    </div>
</div>

<!-- Modal: revisión formal / programación de sustentación (Secretaría) -->
<div id="secActionModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="secActionTitle">
    <div class="absolute inset-0" onclick="closeSecActionModal()" aria-hidden="true"></div>
    <div class="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
            <div class="section-title min-w-0">
                <i data-lucide="clipboard-check" width="17" height="17" style="color:var(--c-slate-500)"></i>
                <span id="secActionTitle">Acción de Secretaría</span>
            </div>
            <button type="button" class="btn btn-outline btn-icon btn-sm shrink-0" onclick="closeSecActionModal()" aria-label="Cerrar">
                <i data-lucide="x" width="16" height="16"></i>
            </button>
        </div>
        <div id="secActionBody" class="p-5 overflow-y-auto space-y-4"></div>
    </div>
</div>

<?php include '../includes/footer.php'; ?>
<?php
/**
 * Prefijo absoluto a la raíz de /frontend/, calculado desde la ruta física
 * del archivo (independiente de SCRIPT_NAME, así funciona en subcarpetas
 * y también en Windows).
 */
$frontend_dir = str_replace('\\', '/', dirname(__DIR__));
$doc_root     = str_replace('\\', '/', realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '');
if ($doc_root !== '' && strpos($frontend_dir, $doc_root) === 0) {
    $base = substr($frontend_dir, strlen($doc_root));
} else {
    $base = '/frontend';
}
$base = rtrim($base, '/');
?>
<!-- Rutas absolutas + versión por fecha de modificación: nunca se sirve código viejo -->
<script src="<?php echo htmlspecialchars($base); ?>/js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/documentService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/stageService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/stageService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/thesisService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/thesisService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/userService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/juryService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/reportService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/services/notificationService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/secretaria/secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/mensajeria.js?v=<?php echo @filemtime(__DIR__ . '/../js/mensajeria.js') ?: time(); ?>"></script>
<script src="<?php echo htmlspecialchars($base); ?>/js/secretaria-resumen.js?v=<?php echo @filemtime(__DIR__ . '/../js/secretaria-resumen.js') ?: time(); ?>"></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    if (window.Mensajeria) Mensajeria.mount({ containerId: 'mensajeriaRoot' });
});
</script>
