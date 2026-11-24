<?php
$page_title  = "Mi Estado - Tesista";
$module_name = "Portal Tesista";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Saludo -->
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="min-w-0">
                    <p class="eyebrow">Portal del tesista</p>
                    <h1 class="page-title" id="studentGreeting">Hola, tesista</h1>
                    <p class="page-subtitle">Sigue el avance de tu tesis etapa por etapa.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <span class="badge badge-neutral" id="studentModalityBadge">Tesista</span>
                    <span class="badge badge-success">
                        <span class="status-dot"></span> Matrícula activa 2026-I
                    </span>
                </div>
            </div>

            <!-- Estado actual + ruta de las 3 etapas -->
            <section class="card relative overflow-hidden">
                <div class="absolute inset-y-0 left-0 w-1.5 bg-amber-500" id="statusAccent"></div>
                <div class="card-body pl-6 space-y-5">

                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div class="space-y-1 min-w-0">
                            <span class="eyebrow">Estado actual</span>
                            <h2 class="text-base sm:text-lg font-bold text-slate-900" id="studentStatusBannerTitle">
                                Cargando…
                            </h2>
                            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl"
                               id="studentStatusBannerDesc">
                                Consultando el estado de tu expediente…
                            </p>
                        </div>

                        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                            <a href="seguimiento.php" class="btn btn-primary">
                                <i data-lucide="clock" class="w-4 h-4"></i>
                                <span>Ver línea de tiempo</span>
                            </a>
                            <a href="historial.php" class="btn btn-outline">
                                <i data-lucide="history" class="w-4 h-4"></i>
                                <span>Historial</span>
                            </a>
                            <a href="expediente.php" class="btn btn-outline">
                                <i data-lucide="file-plus-2" class="w-4 h-4"></i>
                                <span>Nueva solicitud</span>
                            </a>
                        </div>
                    </div>

                    <!-- Stepper de las 3 etapas -->
                    <div class="border-t border-slate-100 mt-4">
                        <div class="flex flex-wrap items-center justify-between gap-2 mt-4 mb-3">
                            <span class="eyebrow">Ruta de las 3 etapas</span>
                            <span id="stageSummary" class="badge badge-primary">Etapa 1 de 3</span>
                        </div>
                        <div id="stageStepper" class="flex items-start gap-1"></div>
                    </div>

                </div>
            </section>

            <!-- Tarjetas principales: las 3 etapas del módulo Tesista -->
            <section class="space-y-3">
                <div class="flex flex-wrap items-end justify-between gap-3">
                    <div class="min-w-0">
                        <p class="eyebrow">Proceso de tesis — Módulo Tesista</p>
                        <h2 class="text-base sm:text-lg font-bold text-slate-900">Etapas del expediente</h2>
                    </div>
                    <span class="text-[11px] text-slate-400">
                        Las etapas se habilitan en orden: completa la anterior para avanzar.
                    </span>
                </div>

                <div id="studentStages" class="card-grid">
                    <p class="text-xs text-slate-400 text-center py-4">
                        <span class="spinner"></span> Cargando etapas…
                    </p>
                </div>
            </section>

            <!-- Documentos y jurados -->
            <div class="grid grid-2">

                <section class="card">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                            Mis documentos oficiales
                        </div>
                        <span class="text-[11px] font-medium text-slate-400">Cargados por Secretaría</span>
                    </div>
                    <div class="card-body">
                        <ul id="studentDocsList" class="stack-sm">
                            <li class="text-xs text-slate-400 text-center py-4">Cargando documentos…</li>
                        </ul>
                    </div>
                </section>

                <section class="card">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="users-2" class="w-4 h-4 text-slate-500"></i>
                            Jurado evaluador designado
                        </div>
                        <span class="text-[11px] font-medium text-slate-400">Terna docente</span>
                    </div>
                    <div class="card-body">
                        <ul id="studentJuriesList" class="stack-sm">
                            <li class="text-xs text-slate-400 text-center py-4">Cargando jurados…</li>
                        </ul>
                    </div>
                </section>

            </div>

        </div>
    </main>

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
