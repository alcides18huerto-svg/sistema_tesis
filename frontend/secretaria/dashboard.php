<?php
$page_title  = "Panel de Secretaría";
$module_name = "Gestión Administrativa y Secretaría";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Mesa de partes</p>
                    <h1 class="page-title">Flujo de revisiones</h1>
                    <p class="page-subtitle">
                        Monitoreo y administración de solicitudes y expedientes en trámite.
                    </p>
                </div>
                <span class="badge badge-primary shrink-0">
                    <span class="status-dot"></span> Mesa de partes activa
                </span>
            </div>

            <!-- Indicadores -->
            <div class="grid grid-3">
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark)">
                        <i data-lucide="folder-open" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiTotalExpedientes">—</p>
                        <p class="metric-label">Expedientes</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                        <i data-lucide="clock" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiPorAsignar">—</p>
                        <p class="metric-label">Por asignar jurado</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-emerald-50);color:var(--c-emerald-700)">
                        <i data-lucide="check-circle-2" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiEvaluando">—</p>
                        <p class="metric-label">En evaluación</p>
                    </div>
                </div>
            </div>

            <!-- Contenido: acciones + expedientes recientes -->
            <div class="grid-aside">

                <!-- Acciones rápidas -->
                <section class="panel">
                    <div class="card-header">
                        <div>
                            <div class="section-title">
                                <i data-lucide="zap" width="17" height="17" style="color:var(--c-primary)"></i>
                                Gestión inmediata
                            </div>
                            <p class="page-subtitle">Tareas normativas prioritarias.</p>
                        </div>
                    </div>

                    <div class="card-body stack-sm">
                        <a href="subir-tesis.php" class="btn btn-primary btn-block" style="justify-content:space-between">
                            <span class="row gap-2">
                                <i data-lucide="upload-cloud" width="16" height="16"></i>
                                <span>Subir tesis oficial</span>
                            </span>
                            <i data-lucide="chevron-right" width="16" height="16"></i>
                        </a>

                        <a href="asignacion-jurado.php" class="btn btn-outline btn-block" style="justify-content:space-between">
                            <span class="row gap-2">
                                <i data-lucide="scale" width="16" height="16"></i>
                                <span>Asignar jurados</span>
                            </span>
                            <span class="badge badge-warning" id="pendingAssignCount">0</span>
                        </a>

                        <a href="expedientes.php" class="btn btn-outline btn-block" style="justify-content:space-between">
                            <span class="row gap-2">
                                <i data-lucide="folder" width="16" height="16"></i>
                                <span>Ver expedientes</span>
                            </span>
                            <i data-lucide="chevron-right" width="16" height="16"></i>
                        </a>

                        <div class="alert alert-info" style="margin-top:.5rem">
                            <i data-lucide="shield-check" width="16" height="16"></i>
                            <p>Tesis validadas conforme a la normativa UNHEVAL.</p>
                        </div>
                    </div>
                </section>

                <!-- Expedientes recientes -->
                <section class="card card-flush lg:col-span-2">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="folder" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Últimos expedientes ingresados
                        </div>
                        <a href="expedientes.php" class="btn btn-ghost btn-sm">Ver todos</a>
                    </div>

                    <div class="table-wrap">
                        <table class="table">
                            <thead>
                                <tr>
                                    <th>Expediente</th>
                                    <th>Tesista</th>
                                    <th>Título</th>
                                    <th>Estado</th>
                                </tr>
                            </thead>
                            <tbody id="recentThesesList">
                                <tr>
                                    <td colspan="4" class="text-center text-muted" style="padding:2rem">
                                        <span class="spinner"></span> Cargando expedientes…
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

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
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
