<?php
$page_title  = "Ver Expediente";
$module_name = "Detalle del Expediente";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in" id="verExpedienteWrap">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="row items-start gap-3 min-w-0">
                    <div class="btn-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark);border:1px solid #bfdbfe">
                        <i data-lucide="folder-open" width="18" height="18"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="eyebrow">Detalle del expediente</p>
                        <h1 class="page-title" id="verExpTitle">Cargando expediente…</h1>
                        <p class="page-subtitle" id="verExpSubtitle">
                            Consulte los datos del expediente, sus jurados y los documentos enviados por etapa.
                        </p>
                    </div>
                </div>
                <a href="expedientes.php" class="btn btn-outline shrink-0">
                    <i data-lucide="arrow-left" width="16" height="16"></i>
                    <span>Volver al listado</span>
                </a>
            </div>

            <!-- Semáforo SLA de 15 días hábiles (renderizado por JS) -->
            <div id="verExpSlaBanner" class="ver-exp-sla" hidden></div>

            <!-- Pestañas de gestión: Validación de Requisitos / Jurados / Estado del Flujo -->
            <nav id="verExpTabs" class="ver-exp-tabs" role="tablist" aria-label="Gestión del expediente">
                <button type="button" data-tab="expDetTab1" class="ver-exp-tab is-active" aria-selected="true">Validación de Requisitos</button>
                <button type="button" data-tab="expDetTab2" class="ver-exp-tab" aria-selected="false">Jurados</button>
                <button type="button" data-tab="expDetTab3" class="ver-exp-tab" aria-selected="false">Estado del Flujo</button>
            </nav>

            <!-- Panel 1: Validación de Requisitos (renderizado por JS) -->
            <section class="card card-pad ver-exp-tab-panel" id="expDetTab1"></section>
            <!-- Panel 2: Asignación de Jurado (renderizado por JS) -->
            <section class="card card-pad ver-exp-tab-panel hidden" id="expDetTab2"></section>
            <!-- Panel 3: Estado del Flujo (renderizado por JS) -->
            <section class="card card-pad ver-exp-tab-panel hidden" id="expDetTab3"></section>

            <!-- Resumen del expediente -->
            <section class="panel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-text" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Informaci?n del expediente
                    </div>
                </div>
                <div class="card-body stack" id="expedienteInfoBox">
                    <p class="text-muted text-center" style="padding:2rem">
                        <span class="spinner"></span> Cargando informaci?n.
                    </p>
                </div>
            </section>


            <!-- Documentos -->
            <section class="panel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="paperclip" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Documentos del expediente
                        <span class="badge badge-neutral" id="documentosCount">0</span>
                    </div>
                </div>
                <div class="card-body" id="documentosBox">
                    <p class="text-muted text-center" style="padding:2rem">
                        <span class="spinner"></span> Cargando documentos…
                    </p>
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
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
