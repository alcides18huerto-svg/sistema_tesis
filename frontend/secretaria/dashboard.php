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
                    <h1 class="page-title">Panel de Secretaría</h1>
                    <p class="page-subtitle">Mesa de partes: recibe expedientes del tesista, verifica requisitos, asigna jurados y da seguimiento hasta la sustentación.</p>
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

            <!-- Alertas de plazos (solo lectura, derivada de reportes existentes) -->
            <section class="panel" id="alertasPanel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="alert-triangle" width="17" height="17" style="color:var(--c-amber-700)"></i>
                        Alertas de plazos
                    </div>
                    <button type="button" class="btn btn-ghost btn-sm" onclick="loadSecretariaAlertas()">
                        <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                    </button>
                </div>
                <div class="card-body space-y-3">
                    <div class="grid grid-3">
                        <div class="metric">
                            <div class="metric-icon" style="background:#fef2f2;color:#dc2626">
                                <i data-lucide="timer" width="19" height="19"></i>
                            </div>
                            <div>
                                <p class="metric-value" id="alertOverdueEval">—</p>
                                <p class="metric-label">Dictámenes vencidos</p>
                            </div>
                        </div>
                        <div class="metric">
                            <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                                <i data-lucide="users" width="19" height="19"></i>
                            </div>
                            <div>
                                <p class="metric-value" id="alertLateJurors">—</p>
                                <p class="metric-label">Jurados con atraso</p>
                            </div>
                        </div>
                        <div class="metric">
                            <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                                <i data-lucide="message-circle-warning" width="19" height="19"></i>
                            </div>
                            <div>
                                <p class="metric-value" id="alertOldObservations">—</p>
                                <p class="metric-label">Observaciones sin corregir</p>
                            </div>
                        </div>
                    </div>
                    <div id="alertasList" class="space-y-2">
                        <p class="text-xs text-slate-400 text-center py-3"><span class="spinner"></span> Cargando alertas…</p>
                    </div>
                </div>
            </section>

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
                        </div>
                    </div>

                    <div class="card-body stack-sm">
                        <a href="asignacion-jurado.php" class="btn btn-primary btn-block" style="justify-content:space-between">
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

                        <a href="flujo-etapas.php" class="btn btn-outline btn-block" style="justify-content:space-between">
                            <span class="row gap-2">
                                <i data-lucide="git-branch" width="16" height="16"></i>
                                <span>Control de etapas</span>
                            </span>
                            <i data-lucide="chevron-right" width="16" height="16"></i>
                        </a>

                        <a href="agenda.php" class="btn btn-outline btn-block" style="justify-content:space-between">
                            <span class="row gap-2">
                                <i data-lucide="calendar-range" width="16" height="16"></i>
                                <span>Agenda de sustentaciones</span>
                            </span>
                            <i data-lucide="chevron-right" width="16" height="16"></i>
                        </a>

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
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/services/reportService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/reportService.js') ?: 1; ?>"></script>
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
