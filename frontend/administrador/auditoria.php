<?php
$page_title  = "Logs de Auditoría";
$module_name = "Logs de Auditoría";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Trazabilidad</p>
                    <h1 class="page-title">Registro de auditoría</h1>
                    <p class="page-subtitle">
                        Historial completo de acciones realizadas en el sistema.
                    </p>
                </div>
                <button type="button" id="auditFilterBtn" class="btn btn-outline shrink-0">
                    <i data-lucide="filter" width="16" height="16"></i>
                    <span>Aplicar filtros</span>
                </button>
            </div>

            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="shield-check" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Eventos registrados
                        <span class="badge badge-neutral" id="auditCount">0</span>
                    </div>

                    <div class="row gap-2 row-wrap">
                        <input type="date" id="auditFrom" class="input" style="width:auto" aria-label="Desde">
                        <input type="date" id="auditTo" class="input" style="width:auto" aria-label="Hasta">
                        <select id="auditAction" class="select" style="width:auto" aria-label="Acción">
                            <option value="">Todas las acciones</option>
                            <option value="LOGIN">Inicio de sesión</option>
                            <option value="CREATE">Creación</option>
                            <option value="UPDATE">Actualización</option>
                            <option value="ASSIGN">Asignación</option>
                            <option value="SUBMIT">Envío</option>
                            <option value="DELETE">Eliminación</option>
                        </select>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Usuario</th>
                                <th>Acción</th>
                                <th>Entidad</th>
                                <th class="col-actions">Origen</th>
                            </tr>
                        </thead>
                        <tbody id="auditList">
                            <tr>
                                <td colspan="5" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando registros…
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Paginación: el historial no estira la página -->
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/50">
                    <span id="auditPageInfo" class="text-xs text-slate-500" aria-live="polite"></span>
                    <div id="auditPagination" class="flex flex-wrap items-center gap-1"></div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/services/documentService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/stageService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/stageService.js') ?: 1; ?>"></script>
<script src="../js/services/thesisService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/thesisService.js') ?: 1; ?>"></script>
<script src="../js/services/userService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/juryService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/reportService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/notificationService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
