<?php
$page_title  = "Seguimiento del Expediente";
$module_name = "Seguimiento del Expediente";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Cabecera del expediente -->
            <section class="card card-pad space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div class="min-w-0">
                        <p class="eyebrow">Trazabilidad</p>
                        <h1 class="page-title">Progreso de tu tesis</h1>
                        <p class="page-subtitle" id="expedienteCodeTitle">Cargando expediente…</p>
                    </div>
                    <span id="expedienteStatusBadge" class="badge badge-warning shrink-0">
                        <span class="status-dot"></span> Cargando…
                    </span>
                </div>

                <div>
                    <div class="flex items-center justify-between mb-2">
                        <span class="eyebrow">Progreso general</span>
                        <span id="generalProgressPercent" class="text-sm font-bold text-[#14532d]">0%</span>
                    </div>
                    <div class="progress"><span id="generalProgressBar" style="width:0%"></span></div>
                </div>
            </section>

            <!-- Línea de tiempo + métricas -->
            <div class="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">

                <section class="card card-pad lg:col-span-3">
                    <div class="section-title mb-6">
                        <i data-lucide="clock" class="w-5 h-5 text-slate-500"></i>
                        Línea de tiempo del trámite
                    </div>
                    <div id="timelineContainer" class="stack"></div>
                </section>

                <div class="stack">
                    <div class="metric flex-col items-center text-center">
                        <p class="eyebrow">Días restantes</p>
                        <div id="remainingDaysVal" class="text-5xl font-black text-amber-500 my-2">–</div>
                        <p class="text-xs font-medium text-slate-500">de 15 días hábiles</p>
                    </div>

                    <div class="metric flex-col items-center text-center">
                        <p class="eyebrow">Jurados que aprobaron</p>
                        <div id="approvedJuriesVal" class="text-5xl font-black text-emerald-600 my-2">
                            0<span class="text-2xl font-bold text-slate-300">/5</span>
                        </div>
                        <div class="progress w-full mt-2">
                            <span id="approvedJuriesBar" class="is-success" style="width:0%"></span>
                        </div>
                    </div>
                </div>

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
<script src="tesista.js?v=<?php echo @filemtime(__DIR__ . '/tesista.js') ?: 1; ?>"></script>
