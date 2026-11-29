<?php
/**
 * Etapa 2 — Borrador de Tesis y Control de Calidad (Módulo Tesista)
 *
 * Arquitectura de la vista: el orden del procedimiento vive en este HTML.
 *   0 Estado → 1 Requisitos → 2 Seguimiento → 3 Observaciones → 4 Resultado
 */
$page_title  = 'Etapa 2: Borrador de Tesis';
$module_name = 'Tesista — Etapa 2 de 3';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- 0. Estado del expediente -->
            <div id="expedienteHeader"></div>

            <!-- Aviso de continuidad -->
            <section id="e2Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                        <span class="w-8 h-8 rounded-full bg-white border border-amber-200 flex items-center justify-center shrink-0">
                            <i data-lucide="lock" class="w-4 h-4 text-amber-600"></i>
                        </span>
                        <div class="min-w-0">
                            <p class="text-sm font-bold text-amber-800">Etapa bloqueada</p>
                            <p class="text-[11px] text-amber-700" id="e2ContinuidadMsg">Esperando aprobación de la Etapa 1</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Pestañas numeradas según el procedimiento -->
            <nav class="tabs-nav" id="e2Tabs" data-active="docs" aria-label="Pasos de la Etapa 2">
                <button type="button" class="tab-btn" data-tab="docs" aria-selected="true">
                    <span class="tab-num w-5 h-5 rounded-full bg-[#f0fdf4] text-[#166534] text-[10px] font-black flex items-center justify-center shrink-0">1</span>
                    <i data-lucide="folder-check" width="15" height="15"></i><span>Requisitos</span>
                </button>
                <button type="button" class="tab-btn" data-tab="seg" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">2</span>
                    <i data-lucide="activity" width="15" height="15"></i><span>Seguimiento</span>
                </button>
                <button type="button" class="tab-btn" data-tab="sub" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">3</span>
                    <i data-lucide="message-square-warning" width="15" height="15"></i><span>Observaciones</span>
                </button>
                <button type="button" class="tab-btn" data-tab="res" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">4</span>
                    <i data-lucide="file-check-2" width="15" height="15"></i><span>Resultado</span>
                </button>
            </nav>

            <!-- 1. Requisitos -->
            <div id="e2ActionPanel" class="card card-pad space-y-4"></div>

            <section class="card card-pad grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="e2Meta">
                <div class="col-span-full lg:col-span-4">
                    <p class="eyebrow mb-2">Datos del expediente</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Título</p>
                            <p class="text-sm font-medium text-slate-800 break-words" id="e2MetaTitle">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código / Expediente</p>
                            <p class="text-sm font-medium text-slate-800" id="e2MetaCode">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado</p>
                            <p class="text-sm font-medium text-slate-800" id="e2MetaStatus">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Asesor</p>
                            <p class="text-sm font-medium text-slate-800" id="e2MetaAdvisor">—</p>
                        </div>
                    </div>
                    <div class="mt-4">
                        <p class="text-[10px] uppercase font-bold text-slate-400 mb-2">Tesistas (1 o 2)</p>
                        <div id="e2Members" class="stack-sm">
                            <p class="text-xs text-slate-400 text-center py-3">Cargando…</p>
                        </div>
                    </div>
                </div>
            </section>

            <section id="e2ChecklistSection" class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Documentos requeridos
                    </div>
                    <span id="e2ChecklistCount" class="text-[11px] font-medium text-slate-400"></span>
                </div>
                <div class="card-body">
                    <ul id="e2ChecklistList" class="stack-sm"></ul>
                </div>
            </section>

            <section id="e2DocsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                        Documentos presentados
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e2DocsList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- 2. Seguimiento -->
            <div id="seguimientoEtapas"></div>

            <!-- 3. Observaciones -->
            <section id="e2ObsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="message-square-warning" class="w-4 h-4 text-slate-500"></i>
                        Observaciones del jurado / asesor
                    </div>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div id="e2ObsListWrap" class="min-w-0">
                            <ul id="e2ObsList" class="stack-sm"></ul>
                        </div>
                        <div id="e2SubsanacionPanel" class="min-w-0"></div>
                    </div>
                </div>
            </section>

            <!-- 4. Resultado -->
            <section id="e2DictamenSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-check" class="w-4 h-4 text-emerald-600"></i>
                        Dictamen de suficiencia del borrador
                    </div>
                </div>
                <div class="card-body">
                    <div class="bg-emerald-50 rounded-xl p-5 border border-emerald-100 space-y-4">
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Dictamen</p>
                                <p class="font-semibold text-slate-800" id="e2DictamenResultado">—</p>
                            </div>
                            <div>
                                <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha</p>
                                <p class="font-semibold text-slate-800" id="e2DictamenFecha">—</p>
                            </div>
                            <div>
                                <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Jurado</p>
                                <p class="font-semibold text-slate-800" id="e2DictamenJurado">—</p>
                            </div>
                        </div>
                        <button type="button" id="e2GoStage3" class="btn btn-primary w-full">
                            <i data-lucide="arrow-right" class="w-4 h-4"></i><span>Continuar a Etapa 3: Sustentación</span>
                        </button>
                    </div>
                </div>
            </section>

        </div>
    </main>

    <?php include '../includes/footer.php'; ?>
    <script src="../js/config.js?v=2026111001"></script>
    <script src="../js/api.js?v=2026111001"></script>
    <script src="../js/services/documentService.js?v=2026111001"></script>
    <script src="../js/services/stageService.js?v=2026111001"></script>
    <script src="../js/services/thesisService.js?v=2026111001"></script>
    <script src="../js/services/userService.js?v=2026111001"></script>
    <script src="../js/services/juryService.js?v=2026111001"></script>
    <script src="../js/services/reportService.js?v=2026111001"></script>
    <script src="../js/services/notificationService.js?v=2026111001"></script>
    <script src="../js/auth.js?v=2026111001"></script>
    <script src="../js/ui.js?v=2026111001"></script>
    <script src="../js/seguimiento-etapas.js?v=<?php echo @filemtime(__DIR__ . '/../js/seguimiento-etapas.js') ?: 1; ?>"></script>
    <script src="../js/checklist.js?v=2026111001"></script>
    <script src="../js/expediente-ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/expediente-ui.js') ?: 1; ?>"></script>
    <script src="../js/stage-documents.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-documents.js') ?: 1; ?>"></script>
    <script src="../js/etapa-tabs.js?v=<?php echo @filemtime(__DIR__ . '/../js/etapa-tabs.js') ?: 1; ?>"></script>
    <script src="etapa2-borrador.js?v=<?php echo @filemtime(__DIR__ . '/etapa2-borrador.js') ?: 1; ?>"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa2Borrador.init();
    });
    </script>
</div>
