<?php
$page_title = "Detalle de Tesis";
$module_name = "Detalle de Expediente";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="flex items-center justify-between gap-3 mb-2">
                <div class="min-w-0">
                    <p class="eyebrow">Repositorio institucional</p>
                    <h1 class="page-title">Detalle de Expediente</h1>
                </div>
                <a href="listado.php" class="btn btn-outline">
                    <i data-lucide="arrow-left" class="w-4 h-4"></i>
                    <span>Volver al listado</span>
                </a>
            </div>

            <div id="loadingState" class="text-center py-8 text-slate-400">
                <p class="text-lg">⏳ Cargando información del expediente…</p>
            </div>

            <div id="detailContainer" style="display:none;">
                <div class="flex flex-col md:flex-row items-start justify-between gap-3 mb-2">
                    <h1 id="thesisTitle" class="text-xl sm:text-2xl font-bold text-slate-900 leading-snug max-w-[70%]">
                        Cargando título…
                    </h1>
                    <span id="thesisStatusBadge" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        Estado
                    </span>
                </div>

                <p id="thesisMeta" class="text-sm text-slate-500 mb-4">
                    Cargando metadatos del expediente…
                </p>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="space-y-4">
                        <div class="card card-pad">
                            <h3 class="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                <i data-lucide="info" class="w-4 h-4 text-slate-400"></i>
                                Información General
                            </h3>
                            <div class="grid grid-cols-2 gap-3 text-sm">
                                <p><b>Estado Actual:</b> <span id="infoStatus">Cargando…</span></p>
                                <p><b>Fecha de Registro:</b> <span id="infoDate">—</span></p>
                                <p><b>Asesor:</b> <span id="infoAdvisor">—</span></p>
                                <p><b>Número de Expediente:</b> <span id="infoExpediente">—</span></p>
                            </div>
                        </div>

                        <div class="card card-pad">
                            <h3 class="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                <i data-lucide="file-text" class="w-4 h-4 text-slate-400"></i>
                                Documentos Adjuntos
                            </h3>
                            <ul id="docsList" class="stack-sm">
                                <li class="text-xs text-slate-400 text-center py-3">Cargando documentos…</li>
                            </ul>
                        </div>

                        <div class="card card-pad text-center">
                            <p class="text-xs text-slate-500 mb-1">Plazo normativo de evaluación</p>
                            <h2 id="remainingDays" class="text-4xl font-black text-slate-500 mb-1">—</h2>
                            <p class="text-xs text-slate-500">días hábiles restantes (Reglamento UNHEVAL)</p>
                        </div>
                    </div>

                    <div class="space-y-4">
                        <div class="card card-pad">
                            <h3 class="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                <i data-lucide="users-2" class="w-4 h-4 text-slate-400"></i>
                                Jurado Evaluador
                            </h3>
                            <ul id="juryList" class="stack-sm">
                                <li class="text-xs text-slate-400 text-center py-3">Cargando jurados…</li>
                            </ul>
                        </div>

                        <div class="card card-pad">
                            <h3 class="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                <i data-lucide="eye" class="w-4 h-4 text-slate-400"></i>
                                Contenido del Documento
                            </h3>
                            <div id="docViewerContainer" class="min-h-[220px] flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-4">
                                <p class="text-xs text-slate-400">Seleccione un documento para ver su contenido.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../assets/vendor/jszip/jszip.min.js?v=<?php echo @filemtime(__DIR__ . '/../assets/vendor/jszip/jszip.min.js') ?: 1; ?>"></script>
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
<script src="../js/document-viewer.js?v=<?php echo @filemtime(__DIR__ . '/../js/document-viewer.js') ?: 1; ?>"></script>
<script src="tesis.js?v=<?php echo @filemtime(__DIR__ . '/tesis.js') ?: 1; ?>"></script>
