<?php
/**
 * Etapa 3 — Sustentación, calificación y acta (Módulo Tesista)
 *
 * Arquitectura de la vista: el orden del procedimiento vive en este HTML.
 *   0 Estado → 1 Requisitos → 2 Seguimiento → 3 Jurado → 4 Resultado
 */
$page_title  = 'Etapa 3: Sustentación de Tesis';
$module_name = 'Tesista — Etapa 3 de 3';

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
            <section id="e3Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                        <span class="w-8 h-8 rounded-full bg-white border border-amber-200 flex items-center justify-center shrink-0">
                            <i data-lucide="lock" class="w-4 h-4 text-amber-600"></i>
                        </span>
                        <div class="min-w-0">
                            <p class="text-sm font-bold text-amber-800">Etapa bloqueada</p>
                            <p class="text-[11px] text-amber-700" id="e3ContinuidadMsg">Esperando aprobación de la Etapa 2</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Pestañas numeradas según el procedimiento -->
            <nav class="tabs-nav" id="e3Tabs" data-active="docs" aria-label="Pasos de la Etapa 3">
                <button type="button" class="tab-btn" data-tab="docs" aria-selected="true">
                    <span class="tab-num w-5 h-5 rounded-full bg-[#f0fdf4] text-[#166534] text-[10px] font-black flex items-center justify-center shrink-0">1</span>
                    <i data-lucide="folder-check" width="15" height="15"></i><span>Requisitos</span>
                </button>
                <button type="button" class="tab-btn" data-tab="seg" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">2</span>
                    <i data-lucide="activity" width="15" height="15"></i><span>Seguimiento</span>
                </button>
                <button type="button" class="tab-btn" data-tab="jur" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">3</span>
                    <i data-lucide="users" width="15" height="15"></i><span>Jurado</span>
                </button>
                <button type="button" class="tab-btn" data-tab="res" aria-selected="false">
                    <span class="tab-num w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0">4</span>
                    <i data-lucide="file-check-2" width="15" height="15"></i><span>Resultado</span>
                </button>
            </nav>

            <!-- 1. Requisitos -->
            <div id="e3ActionPanel" class="card card-pad space-y-4"></div>

            <section class="card card-pad grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="e3Meta">
                <div class="col-span-full lg:col-span-4">
                    <p class="eyebrow mb-2">Datos del expediente</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Título</p>
                            <p class="text-sm font-medium text-slate-800 break-words" id="e3MetaTitle">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código / Expediente</p>
                            <p class="text-sm font-medium text-slate-800" id="e3MetaCode">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado</p>
                            <p class="text-sm font-medium text-slate-800" id="e3MetaStatus">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Asesor</p>
                            <p class="text-sm font-medium text-slate-800" id="e3MetaAdvisor">—</p>
                        </div>
                    </div>
                    <div class="mt-4">
                        <p class="text-[10px] uppercase font-bold text-slate-400 mb-2">Tesistas (1 o 2)</p>
                        <div id="e3Members" class="stack-sm">
                            <p class="text-xs text-slate-400 text-center py-3">Cargando…</p>
                        </div>
                    </div>
                </div>
            </section>

            <section id="e3ChecklistSection" class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Documentos requeridos
                    </div>
                    <span id="e3ChecklistCount" class="text-[11px] font-medium text-slate-400"></span>
                </div>
                <div class="card-body">
                    <ul id="e3ChecklistList" class="stack-sm"></ul>
                </div>
            </section>

            <section id="e3DocsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                        Documentos presentados
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e3DocsList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- 2. Seguimiento -->
            <div id="seguimientoEtapas"></div>

            <!-- 3. Jurado -->
            <section id="e3JuradoSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users-2" class="w-4 h-4 text-slate-500"></i>
                        Jurado evaluador
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e3JuradoList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- 4. Resultado -->
            <section id="e3ProgramacionSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="calendar" class="w-4 h-4 text-slate-500"></i>
                        Programación de la sustentación
                    </div>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha</p><p class="font-semibold text-slate-800" id="e3Fecha">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Hora</p><p class="font-semibold text-slate-800" id="e3Hora">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Lugar</p><p class="font-semibold text-slate-800" id="e3Lugar">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Modalidad</p><p class="font-semibold text-slate-800" id="e3Modalidad">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Resolución</p><p class="font-semibold text-slate-800" id="e3Resolucion">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado</p><p class="font-semibold text-slate-800" id="e3EstadoProg">—</p></div>
                    </div>
                </div>
            </section>

            <section id="e3CalificacionSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="award" class="w-4 h-4 text-emerald-600"></i>
                        Calificación y acta de sustentación
                    </div>
                </div>
                <div class="card-body space-y-4">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Calificación individual</p><p class="font-semibold text-slate-800" id="e3Calificacion">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Resultado</p><p class="font-semibold text-slate-800" id="e3Resultado">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">N.º Acta</p><p class="font-semibold text-slate-800" id="e3ActaNumero">—</p></div>
                        <div><p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha acta</p><p class="font-semibold text-slate-800" id="e3ActaFecha">—</p></div>
                    </div>
                    <button type="button" id="e3DescargarActa" class="btn btn-primary w-auto">
                        <i data-lucide="download" class="w-4 h-4"></i><span>Descargar acta de sustentación</span>
                    </button>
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
    <script src="etapa3-sustentacion.js?v=<?php echo @filemtime(__DIR__ . '/etapa3-sustentacion.js') ?: 1; ?>"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa3Sustentacion.init();
    });
    </script>
</div>
