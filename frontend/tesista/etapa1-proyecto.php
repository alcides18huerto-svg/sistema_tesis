<?php
/**
 * Etapa 1 — Elaboración y Aprobación del Proyecto de Tesis
 * Módulo Tesista — UNHEVAL
 */
$page_title  = 'Etapa 1: Proyecto de Tesis';
$module_name = 'Tesista — Etapa 1 de 3';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Cabecera del expediente: stepper de 3 etapas + estado + semáforo -->
            <div id="expedienteHeader"></div>

            <!-- Navegación por pestañas de la etapa -->
            <nav class="tabs-nav" id="e1Tabs" data-active="docs" aria-label="Secciones de la Etapa 1">
                <button type="button" class="tab-btn" data-tab="docs" aria-selected="true">
                    <i data-lucide="folder-check" width="15" height="15"></i><span>Documentos</span>
                </button>
                <button type="button" class="tab-btn" data-tab="seg" aria-selected="false">
                    <i data-lucide="activity" width="15" height="15"></i><span>Seguimiento</span>
                </button>
                <button type="button" class="tab-btn" data-tab="sub" aria-selected="false">
                    <i data-lucide="message-square-warning" width="15" height="15"></i><span>Subsanación</span>
                </button>
                <button type="button" class="tab-btn" data-tab="res" aria-selected="false">
                    <i data-lucide="file-check-2" width="15" height="15"></i><span>Resultado</span>
                </button>
            </nav>

            <!-- Guía normativa: qué debe subir el tesista en ESTA etapa -->
            <section class="card card-pad" id="e1GuiaSection">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="info" class="w-4 h-4 text-slate-500"></i>
                        ¿Qué debes subir en esta etapa?
                    </div>
                    <span class="badge badge-neutral">Etapa 1 · Proyecto de Tesis</span>
                </div>
                <div class="card-body stack-sm">
                    <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">
                        <p class="text-xs font-bold text-slate-800 mb-1">Archivo principal</p>
                        <p class="text-[13px] text-slate-600 leading-relaxed">
                            Documento del <strong>Proyecto de Tesis</strong> en PDF (y/o Word editable según validación
                            de formato), con planteamiento del problema, marco teórico, hipótesis, metodología,
                            cronograma y presupuesto.
                        </p>
                    </div>
                    <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">
                        <p class="text-xs font-bold text-slate-800 mb-1">Documentos administrativos</p>
                        <p class="text-[13px] text-slate-600 leading-relaxed">
                            Solicitud dirigida al <strong>Decano / Director de la Unidad de Investigación</strong>,
                            carta de aceptación del asesor y comprobante de pago por derecho de inscripción de proyecto.
                        </p>
                    </div>
                    <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">
                        <p class="text-xs font-bold text-slate-800 mb-1">Subsanación (si aplica)</p>
                        <p class="text-[13px] text-slate-600 leading-relaxed">
                            Versión corregida del proyecto y la matriz o carta de levantamiento de observaciones
                            tras la revisión del jurado.
                        </p>
                    </div>
                </div>
            </section>

            <!-- Mensajes / notificaciones del expediente -->
            <section id="etapaMessages" class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="message-square" class="w-4 h-4 text-slate-500"></i>
                        Mensajes
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" onclick="MensajesPanel.markAll()">
                        <i data-lucide="check-check" width="14" height="14"></i>
                        <span>Marcar todo como leído</span>
                    </button>
                </div>
                <div class="card-body">
                    <div id="etapaMessagesList" class="stack-sm">
                        <p class="text-xs text-slate-400 text-center py-4"><span class="spinner"></span> Cargando mensajes…</p>
                    </div>
                </div>
            </section>

            <!-- Seguimiento de los procesos dentro de cada etapa -->
            <div id="seguimientoEtapas"></div>

            <!-- Datos del expediente -->
            <section class="card card-pad grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="e1Meta">
                <div class="col-span-full lg:col-span-4">
                    <p class="eyebrow mb-2">Datos del expediente (compartidos en las 3 etapas)</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Título</p>
                            <p class="text-sm font-medium text-slate-800 break-words" id="e1MetaTitle">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código / Expediente</p>
                            <p class="text-sm font-medium text-slate-800" id="e1MetaCode">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado</p>
                            <p class="text-sm font-medium text-slate-800" id="e1MetaStatus">—</p>
                        </div>
                        <div class="bg-slate-50 rounded-xl p-4">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Asesor</p>
                            <p class="text-sm font-medium text-slate-800" id="e1MetaAdvisor">—</p>
                        </div>
                    </div>
                    <div class="mt-4">
                        <p class="text-[10px] uppercase font-bold text-slate-400 mb-2">Tesistas (1 o 2)</p>
                        <div id="e1Members" class="stack-sm">
                            <p class="text-xs text-slate-400 text-center py-3">Cargando…</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Restricción de continuidad -->
            <section id="e1Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-5">
                        <div class="flex items-start gap-3">
                            <div class="shrink-0 mt-0.5"><i data-lucide="shield-check" class="w-5 h-5 text-[#14532d]"></i></div>
                            <div class="min-w-0">
                                <p class="text-sm font-semibold text-[#166534]">Etapa habilitada</p>
                                <p class="text-[10px] text-[#14532d] mt-1">
                                    Puedes iniciar el registro del proyecto de tesis.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Wizard de pasos -->
            <section class="card card-pad" id="e1StepsSection">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Pasos del procedimiento — Proyecto de Tesis
                    </div>
                    <span class="text-[11px] font-medium text-slate-400" id="e1StepCounter">Paso 1 de 15</span>
                </div>
                <div class="card-body">

                    <div class="mb-6">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-[10px] font-bold text-slate-500 uppercase">Avance de pasos</span>
                            <span class="text-xs font-bold text-[#14532d]" id="e1StepsPct">0%</span>
                        </div>
                        <div class="progress h-2"><span id="e1StepsBar" style="width:0%"></span></div>
                    </div>

                    <div id="e1StepsList" class="space-y-2">
                        <!-- Se renderiza con JS -->
                    </div>

                </div>
            </section>

            <!-- Panel de acción del paso actual -->
            <div id="e1ActionPanel" class="card card-pad space-y-4">
                <!-- Se renderiza con JS -->
            </div>

            <!-- Checklist de documentos requeridos -->
            <section id="e1ChecklistSection" class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Documentos requeridos
                    </div>
                    <span id="e1ChecklistCount" class="text-[11px] font-medium text-slate-400"></span>
                </div>
                <div class="card-body">
                    <ul id="e1ChecklistList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- Documentos presentados -->
            <section id="e1DocsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                        Documentos presentados en esta etapa
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e1DocsList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- Observaciones recibidas -->
            <section id="e1ObsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="message-square-warning" class="w-4 h-4 text-slate-500"></i>
                        Observaciones del jurado / asesor
                    </div>
                </div>
                <div class="card-body">
                    <!-- Vistá dividida: izquierda observaciones, derecha subsanación -->
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div id="e1ObsListWrap" class="min-w-0">
                            <ul id="e1ObsList" class="stack-sm"></ul>
                        </div>
                        <div id="e1SubsanacionPanel" class="min-w-0"></div>
                    </div>
                </div>
            </section>

            <!-- Resolución de aprobación -->
            <section id="e1ResSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-check" class="w-4 h-4 text-emerald-600"></i>
                        Resolución de Aprobación del Proyecto
                    </div>
                </div>
                <div class="card-body">
                    <div class="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
                        <p class="text-sm text-emerald-800 mb-4">
                            Su proyecto ha sido aprobado. La resolución decanal autoriza el avance a la Etapa 2.
                        </p>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div class="text-sm">
                                <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">N.º Resolución</p>
                                <p class="font-semibold text-slate-800" id="e1ResNumber">—</p>
                            </div>
                            <div class="text-sm">
                                <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha</p>
                                <p class="font-semibold text-slate-800" id="e1ResDate">—</p>
                            </div>
                        </div>
                        <button type="button" id="e1GoStage2" class="btn btn-primary w-full">
                            <i data-lucide="arrow-right" class="w-4 h-4"></i><span>Continuar a Etapa 2: Borrador y Sustentación</span>
                        </button>
                    </div>
                </div>
            </section>

            <!-- Línea de tiempo / trazabilidad del expediente -->
            <section class="card card-pad mt-4">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="activity" class="w-4 h-4 text-slate-500"></i>
                        Trazabilidad del expediente
                    </div>
                </div>
                <div class="card-body">
                    <div id="e1Timeline" class="stack border-l border-slate-200 pl-4"></div>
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
    <script src="../js/mensajes.js?v=<?php echo @filemtime(__DIR__ . '/../js/mensajes.js') ?: 1; ?>"></script>
    <script src="../js/seguimiento-etapas.js?v=<?php echo @filemtime(__DIR__ . '/../js/seguimiento-etapas.js') ?: 1; ?>"></script>
    <script src="../js/secciones-plegables.js?v=<?php echo @filemtime(__DIR__ . '/../js/secciones-plegables.js') ?: 1; ?>"></script>
    <script src="../js/checklist.js?v=2026111001"></script>
    <script src="../js/expediente-ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/expediente-ui.js') ?: 1; ?>"></script>
    <script src="../js/stage-documents.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-documents.js') ?: 1; ?>"></script>
    <script src="../js/etapa-tabs.js?v=<?php echo @filemtime(__DIR__ . '/../js/etapa-tabs.js') ?: 1; ?>"></script>
    <script src="etapa1-proyecto.js?v=<?php echo @filemtime(__DIR__ . '/etapa1-proyecto.js') ?: 1; ?>"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa1Proyecto.init();
    });
    </script>
</div>
