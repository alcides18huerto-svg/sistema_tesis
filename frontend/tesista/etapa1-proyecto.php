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

            <!-- Cabecera del expediente -->
            <section class="card card-pad relative overflow-hidden">
                <div class="absolute inset-y-0 right-0 w-8 bg-[#f0fdf4]/60"></div>
                <div class="card-body">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div class="min-w-0">
                            <p class="eyebrow">Expediente de tesis · Etapa 1 de 3 · Proyecto</p>
                            <h1 class="page-title text-xl sm:text-2xl font-bold text-slate-900" id="e1Title">Proyecto de Tesis</h1>
                            <p class="page-subtitle text-sm text-slate-600" id="e1Subtitle">Cargando expediente…</p>
                        </div>
                        <div class="flex items-center gap-3 shrink-0">
                            <span id="e1StatusBadge" class="badge badge-neutral shrink-0">
                                <span class="status-dot"></span> Cargando…
                            </span>
                            <span id="e1ProgressText" class="text-sm font-bold text-[#14532d] hidden">0%</span>
                        </div>
                    </div>
                    <div class="mt-4">
                        <div class="flex items-center justify-between mb-1">
                            <span class="eyebrow text-[10px]">Progreso general del expediente</span>
                            <span class="text-xs font-bold text-[#14532d]" id="e1ProgressPct">0%</span>
                        </div>
                        <div class="progress h-2"><span id="e1ProgressBar" class="is-primary" style="width:0%"></span></div>
                    </div>
                </div>
            </section>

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
            <section class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="list-checks" class="w-4 h-4 text-slate-500"></i>
                        Pasos del procedimiento — Proyecto de Tesis
                    </div>
                    <span class="text-[11px] font-medium text-slate-400" id="e1StepCounter">Paso 1 de 14</span>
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
                    <ul id="e1ObsList" class="stack-sm"></ul>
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
    <script src="../js/checklist.js?v=2026111001"></script>
    <script src="../js/stage-documents.js?v=2026111001"></script>
    <script src="etapa1-proyecto.js?v=2026111001"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa1Proyecto.init();
    });
    </script>
</div>
