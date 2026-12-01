<?php
$page_title  = "Historial de Solicitudes";
$module_name = "Historial de Solicitudes y Revisiones";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="tesista-shell lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Historial de solicitudes y revisiones</h1>
                </div>
                <div class="row gap-2 shrink-0">
                    <button type="button" id="historyRefreshBtn" class="btn btn-outline btn-sm">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Actualizar</span>
                    </button>
                    <a href="expediente.php" class="btn btn-primary btn-sm">
                        <i data-lucide="file-plus-2" class="w-4 h-4"></i>
                        <span>Nueva solicitud</span>
                    </a>
                </div>
            </div>

            <!-- Resumen -->
            <div id="historySummary" class="grid grid-3">
                <div class="metric">
                    <div class="metric-icon" style="background:#f0fdf4;color:#14532d"><i data-lucide="files" class="w-4 h-4"></i></div>
                    <div>
                        <p class="metric-value" id="historyTotal">—</p>
                        <p class="metric-label">Solicitudes enviadas</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:#f0fdf4;color:#15803d"><i data-lucide="check-circle-2" class="w-4 h-4"></i></div>
                    <div>
                        <p class="metric-value" id="historyApproved">—</p>
                        <p class="metric-label">Revisiones aprobadas</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:#fffbeb;color:#d97706"><i data-lucide="message-square-warning" class="w-4 h-4"></i></div>
                    <div>
                        <p class="metric-value" id="historyObservations">—</p>
                        <p class="metric-label">Observaciones recibidas</p>
                    </div>
                </div>
            </div>

            <!-- Listado -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="history" class="w-4 h-4 text-slate-500"></i>
                        Mis solicitudes
                        <span class="badge badge-neutral" id="historyCount">0</span>
                    </div>
                    <div class="row gap-2">
                        <select id="historyStatusFilter" class="select" style="min-width:10rem">
                            <option value="">Todos los estados</option>
                            <option value="REGISTRADO">Registrado</option>
                            <option value="EN_REVISION">En revisión</option>
                            <option value="APROBADO">Aprobado</option>
                            <option value="RECHAZADO">Rechazado</option>
                            <option value="OBSERVADO">Observado</option>
                        </select>
                    </div>
                </div>
                <div class="card-body">
                    <div id="historyList" class="stack-sm">
                        <p class="text-xs text-slate-400 text-center py-4">
                            <span class="spinner"></span> Cargando historial…
                        </p>
                    </div>
                </div>
            </section>

            <!-- Detalle de la solicitud seleccionada -->
            <div id="historyDetail" class="hidden space-y-6">

                <section class="card card-pad">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="min-w-0">
                            <h2 class="text-base sm:text-lg font-bold text-slate-900" id="hdTitle">—</h2>
                            <p class="text-xs text-slate-500 mt-1" id="hdMeta">—</p>
                        </div>
                        <span class="badge badge-neutral shrink-0" id="hdStatus">—</span>
                    </div>

                    <!-- Qué envió el tesista y en qué punto está -->
                    <div class="alert alert-info mt-3" id="hdSubmissionBox">
                        <i data-lucide="send" class="w-4 h-4"></i>
                        <div class="min-w-0">
                            <p class="text-xs font-bold" id="hdSubmissionStage">—</p>
                            <p class="text-xs mt-0.5" id="hdSubmissionNext">—</p>
                        </div>
                    </div>

                    <!-- Datos declarados en el FUT -->
                    <div id="hdFutBox" class="hidden mt-4 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4]/60 p-4">
                        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <p class="text-xs font-bold uppercase tracking-wide text-[#14532d]">Formulario Único de Trámite (FUT)</p>
                            <span id="hdFutDeclaration" class="badge badge-success hidden">Declaración jurada aceptada</span>
                        </div>
                        <dl id="hdFut" class="grid gap-x-6 gap-y-2 sm:grid-cols-2"></dl>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                        <div class="rounded-lg border border-slate-200 p-3">
                            <p class="text-[10px] uppercase font-bold text-slate-400">Jurados</p>
                            <p class="text-lg font-black text-slate-800" id="hdTotalJuries">—</p>
                        </div>
                        <div class="rounded-lg border border-slate-200 p-3">
                            <p class="text-[10px] uppercase font-bold text-slate-400">Aprobadas</p>
                            <p class="text-lg font-black text-emerald-600" id="hdApproved">—</p>
                        </div>
                        <div class="rounded-lg border border-slate-200 p-3">
                            <p class="text-[10px] uppercase font-bold text-slate-400">Pendientes</p>
                            <p class="text-lg font-black text-amber-500" id="hdPending">—</p>
                        </div>
                        <div class="rounded-lg border border-slate-200 p-3">
                            <p class="text-[10px] uppercase font-bold text-slate-400">Observaciones</p>
                            <p class="text-lg font-black text-rose-600" id="hdObservations">—</p>
                        </div>
                    </div>

                    <div class="mt-4">
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="text-xs font-bold text-[#14532d]" id="hdProgressPct">0%</span>
                        </div>
                        <div class="progress"><span id="hdProgressBar" style="width:0%"></span></div>
                    </div>

                    <div class="mt-4">
                        <ul id="hdMembers" class="stack-sm"></ul>
                    </div>

                    <div class="mt-4">
                        <ul id="hdDocuments" class="stack-sm"></ul>
                    </div>
                </section>

                <section class="card card-flush">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="users-2" class="w-4 h-4 text-slate-500"></i>
                            Revisiones de los jurados
                        </div>
                        <span class="text-[11px] font-medium text-slate-400" id="hdReviewsHint"></span>
                    </div>
                    <div class="card-body">
                        <div id="hdReviews" class="stack-sm"></div>
                    </div>
                </section>

                <section class="card card-flush">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="message-square-warning" class="w-4 h-4 text-slate-500"></i>
                            Observaciones recibidas
                            <span class="badge badge-warning" id="hdObsCount">0</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <ul id="hdObservationsList" class="stack-sm"></ul>
                    </div>
                </section>

                <section class="card card-flush">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="git-commit-vertical" class="w-4 h-4 text-slate-500"></i>
                            Línea de tiempo
                        </div>
                    </div>
                    <div class="card-body">
                        <ul id="hdTimeline" class="stack-sm"></ul>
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
<script src="tesista.js?v=<?php echo @filemtime(__DIR__ . '/tesista.js') ?: 1; ?>"></script>
