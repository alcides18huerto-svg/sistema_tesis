<?php
$page_title  = "Supervisión Global";
$module_name = "Monitoreo de Expedientes";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Gobierno del sistema</p>
                    <h1 class="page-title">Supervisión de expedientes</h1>
                    <p class="page-subtitle">
                        Monitoreo global de las 3 etapas con alertas de vencimiento de los
                        <strong>15 días hábiles</strong> normativos.
                    </p>
                </div>
                <button type="button" id="supervisionReloadBtn" class="btn btn-outline shrink-0">
                    <i data-lucide="refresh-cw" width="15" height="15"></i><span>Actualizar</span>
                </button>
            </div>

            <div class="grid grid-3">
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark)">
                        <i data-lucide="folder" width="19" height="19"></i>
                    </div>
                    <div><p class="metric-value" id="supTotal">—</p><p class="metric-label">Expedientes</p></div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                        <i data-lucide="alarm-clock" width="19" height="19"></i>
                    </div>
                    <div><p class="metric-value" id="supAtRisk">—</p><p class="metric-label">Por vencer</p></div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-red-50);color:var(--c-red-700)">
                        <i data-lucide="octagon-alert" width="19" height="19"></i>
                    </div>
                    <div><p class="metric-value" id="supOverdue">—</p><p class="metric-label">Vencidos</p></div>
                </div>
            </div>

            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="layout-dashboard" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Panel global
                        <span class="badge badge-neutral" id="supervisionCount">0</span>
                    </div>
                    <div class="row gap-2 row-wrap">
                        <input type="search" id="supSearch" class="input" style="min-width:14rem"
                               placeholder="Buscar por código, tesista o título…" aria-label="Buscar">
                        <select id="supStageFilter" class="select" style="width:auto" aria-label="Filtrar por etapa">
                            <option value="">Todas las etapas</option>
                            <option value="PROYECTO">1. Proyecto</option>
                            <option value="BORRADOR">2. Borrador</option>
                            <option value="SUSTENTACION">3. Sustentación</option>
                        </select>
                        <select id="supStatusFilter" class="select" style="width:auto" aria-label="Filtrar por estado">
                            <option value="">Todos los estados</option>
                            <option value="REGISTRADO">Registrado</option>
                            <option value="EN_REVISION">En revisión</option>
                            <option value="OBSERVADO">Observado</option>
                            <option value="APROBADO">Aprobado</option>
                            <option value="SUSTENTADO">Sustentado</option>
                            <option value="RECHAZADO">Rechazado</option>
                        </select>
                    </div>
                </div>
                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Expediente</th>
                                <th>Tesista</th>
                                <th>Etapa</th>
                                <th>Estado</th>
                                <th>Plazo (15 días hábiles)</th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="supervisionTbody">
                            <tr><td colspan="6" class="text-center text-muted" style="padding:2rem">
                                <span class="spinner"></span> Cargando expedientes…
                            </td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- Paginación: mantiene el panel con altura controlada -->
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/50">
                    <span id="supervisionPageInfo" class="text-xs text-slate-500" aria-live="polite"></span>
                    <div id="supervisionPagination" class="flex flex-wrap items-center gap-1"></div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
