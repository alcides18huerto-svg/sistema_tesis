<?php
/**
 * Etapa 3 — Sustentación de tesis (Módulo Tesista)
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

            <!-- Cabecera del expediente -->
            <section class="card card-pad relative overflow-hidden">
                <div class="absolute inset-y-0 right-0 w-8 bg-[#f0fdf4]/60"></div>
                <div class="card-body">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div class="min-w-0">
                            <p class="eyebrow">Expediente de tesis · Etapa 3 de 3 · Sustentación</p>
                            <h1 class="page-title text-xl sm:text-2xl font-bold text-slate-900" id="e3Title">Sustentación de Tesis</h1>
                            <p class="page-subtitle text-sm text-slate-600" id="e3Subtitle">Cargando expediente…</p>
                        </div>
                        <div class="flex items-center gap-3 shrink-0">
                            <span id="e3StatusBadge" class="badge badge-neutral shrink-0">
                                <span class="status-dot"></span> Cargando…
                            </span>
                            <span id="e3ProgressText" class="text-sm font-bold text-[#14532d] hidden">0%</span>
                        </div>
                    </div>
                    <div class="mt-4">
                        <div class="flex items-center justify-between mb-1">
                            <span class="eyebrow text-[10px]">Progreso general del expediente</span>
                            <span class="text-xs font-bold text-[#14532d]" id="e3ProgressPct">0%</span>
                        </div>
                        <div class="progress h-2"><span id="e3ProgressBar" class="is-primary" style="width:0%"></span></div>
                    </div>
                </div>
            </section>

            <!-- Datos del expediente -->
            <section class="card card-pad grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="e3Meta">
                <div class="col-span-full lg:col-span-4">
                    <p class="eyebrow mb-2">Datos del expediente (compartidos en las 3 etapas)</p>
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

            <!-- Restricción de continuidad -->
            <section id="e3Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="rounded-xl border border-amber-200 bg-amber-50 p-5">
                        <div class="flex items-start gap-3">
                            <div class="shrink-0 mt-0.5"><i data-lucide="lock" class="w-5 h-5 text-amber-600"></i></div>
                            <div class="min-w-0">
                                <p class="text-sm font-semibold text-amber-800">Etapa bloqueada</p>
                                <p class="text-[10px] text-amber-600 mt-1" id="e3ContinuidadMsg">Esperando aprobación de la Etapa 2</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Wizard de pasos -->
            <section class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Pasos del procedimiento — Sustentación de Tesis
                    </div>
                    <span class="text-[11px] font-medium text-slate-400" id="e3StepCounter">Paso 1 de 13</span>
                </div>
                <div class="card-body">

                    <div class="mb-6">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-[10px] font-bold text-slate-500 uppercase">Avance de pasos</span>
                            <span class="text-xs font-bold text-[#14532d]" id="e3StepsPct">0%</span>
                        </div>
                        <div class="progress h-2"><span id="e3StepsBar" style="width:0%"></span></div>
                    </div>

                    <div id="e3StepsList" class="space-y-2">
                        <!-- Se renderiza con JS -->
                    </div>

                </div>
            </section>

            <!-- Panel de acción del paso actual -->
            <div id="e3ActionPanel" class="card card-pad space-y-4">
                <!-- Se renderiza con JS -->
            </div>

            <!-- Checklist de documentos requeridos -->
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

            <!-- Documentos presentados -->
            <section id="e3DocsSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                        Documentos presentados en esta etapa
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e3DocsList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- Programación de sustentación -->
            <section id="e3ProgramacionSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="calendar" class="w-4 h-4 text-slate-500"></i>
                        Programación de Sustentación
                    </div>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha</p>
                            <p class="font-semibold text-slate-800" id="e3Fecha">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Hora</p>
                            <p class="font-semibold text-slate-800" id="e3Hora">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Lugar</p>
                            <p class="font-semibold text-slate-800" id="e3Lugar">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Modalidad</p>
                            <p class="font-semibold text-slate-800" id="e3Modalidad">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Resolución</p>
                            <p class="font-semibold text-slate-800" id="e3Resolucion">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado</p>
                            <p class="font-semibold text-slate-800" id="e3EstadoProg">—</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Jurado asignado -->
            <section id="e3JuradoSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users-2" class="w-4 h-4 text-slate-500"></i>
                        Jurado Asignado
                    </div>
                </div>
                <div class="card-body">
                    <ul id="e3JuradoList" class="stack-sm"></ul>
                </div>
            </section>

            <!-- Calificación y acta -->
            <section id="e3CalificacionSection" class="hidden card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="award" class="w-4 h-4 text-emerald-600"></i>
                        Calificación y Acta de Sustentación
                    </div>
                </div>
                <div class="card-body">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Calificación individual</p>
                            <p class="font-semibold text-slate-800" id="e3Calificacion">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Resultado</p>
                            <p class="font-semibold text-slate-800" id="e3Resultado">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">N.º Acta</p>
                            <p class="font-semibold text-slate-800" id="e3ActaNumero">—</p>
                        </div>
                        <div class="text-sm">
                            <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha acta</p>
                            <p class="font-semibold text-slate-800" id="e3ActaFecha">—</p>
                        </div>
                    </div>
                    <div class="mt-4">
                        <button type="button" id="e3DescargarActa" class="btn btn-primary w-auto">
                            <i data-lucide="download" class="w-4 h-4"></i><span>Descargar acta de sustentación</span>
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
                    <div id="e3Timeline" class="stack border-l border-slate-200 pl-4"></div>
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
    <script src="../js/checklist.js?v=2026111001"></script>
    <script src="../js/stage-documents.js?v=2026111001"></script>
    <script src="etapa3-sustentacion.js?v=2026111001"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa3Sustentacion.init();
    });
    </script>
</div>
