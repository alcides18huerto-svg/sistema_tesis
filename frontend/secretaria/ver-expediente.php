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
                        <h1 class="page-title" id="verExpTitle">Cargando expediente…</h1>
                        <p class="page-subtitle">Detalle del expediente: verifica requisitos, revisa jurado asignado y da seguimiento al flujo con tesista y jurado.</p>
                    </div>
                </div>
                <a href="expedientes.php" class="btn btn-outline shrink-0">
                    <i data-lucide="arrow-left" width="16" height="16"></i>
                    <span>Volver al listado</span>
                </a>
            </div>


            <div id="verExpSlaBanner" class="ver-exp-sla" hidden></div>

            <!-- Una sola barra de pestañas, en orden de procedimiento. UI.initTabs la cablea. -->
            <nav id="verExpTabs" class="tabs-nav" data-tabs="auto" role="tablist" aria-label="Pasos del expediente">
                <button type="button" class="tab-btn" role="tab" data-tab="expDetTab1" aria-controls="expDetTab1" aria-selected="true">
                    <span class="tab-num w-5 h-5 rounded-full bg-[#f0fdf4] text-[#166534] text-[10px] font-black flex items-center justify-center shrink-0">1</span>
                    <i data-lucide="list-checks" width="15" height="15"></i><span>Requisitos</span>
                </button>
                <button type="button" class="tab-btn" role="tab" data-tab="expDetTab2" aria-controls="expDetTab2" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">2</span>
                    <i data-lucide="users" width="15" height="15"></i><span>Jurado</span>
                </button>
                <button type="button" class="tab-btn" role="tab" data-tab="expDetTab3" aria-controls="expDetTab3" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">3</span>
                    <i data-lucide="activity" width="15" height="15"></i><span>Seguimiento</span>
                </button>
            </nav>

            <div id="expDetTab1" class="card card-pad" role="tabpanel" aria-label="Requisitos"></div>
            <div id="expDetTab2" class="card card-pad" role="tabpanel" aria-label="Jurado" hidden></div>
            <div id="expDetTab3" role="tabpanel" aria-label="Seguimiento" hidden>
                <div id="expDetFlowStatus"></div>
            </div>

            <!-- Resumen del expediente -->
            <section class="panel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-text" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Información del expediente
                    </div>
                </div>
                <div class="card-body stack" id="expedienteInfoBox">
                    <p class="text-muted text-center" style="padding:2rem">
                        <span class="spinner"></span> Cargando información.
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

<!-- Modal: revisión formal (Secretaría) -->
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
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
