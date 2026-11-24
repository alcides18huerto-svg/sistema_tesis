<?php
$page_title  = "Bandeja de Evaluación";
$module_name = "Portal del Jurado Evaluador";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Revisión de expedientes</p>
                    <h1 class="page-title">Tesis asignadas para evaluación</h1>
                    <p class="page-subtitle">
                        Revise, analice y dictamine los expedientes que le fueron asignados.
                        Cada expediente pasa por <strong>3 etapas</strong>: Proyecto → Borrador → Sustentación.
                    </p>
                </div>
                <div class="row gap-2 shrink-0"></div>
            </div>

            <!-- Indicadores -->
            <div class="grid grid-3">
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark)">
                        <i data-lucide="inbox" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiTotal">—</p>
                        <p class="metric-label">Asignadas</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-emerald-50);color:var(--c-emerald-700)">
                        <i data-lucide="check-circle-2" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiOk">—</p>
                        <p class="metric-label">En plazo</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-red-50);color:var(--c-red-700)">
                        <i data-lucide="alarm-clock" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="kpiRisk">—</p>
                        <p class="metric-label">Por vencer</p>
                    </div>
                </div>
            </div>

            <!-- Bandeja de entrada -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="inbox" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Bandeja de entrada
                        <span class="badge badge-neutral" id="juradoCount">0</span>
                    </div>

                    <div class="row gap-2 row-wrap">
                        <div class="relative">
                            <input type="search" id="searchInput" class="input"
                                   placeholder="Buscar por tesista o título…"
                                   style="min-width:14rem" aria-label="Buscar expedientes">
                        </div>
                        <select id="stageFilter" class="select" style="width:auto" aria-label="Filtrar por etapa">
                            <option value="">Todas las etapas</option>
                            <option value="PROYECTO">1. Proyecto</option>
                            <option value="BORRADOR">2. Borrador</option>
                            <option value="SUSTENTACION">3. Sustentación</option>
                        </select>
                        <select id="statusFilter" class="select" style="width:auto" aria-label="Filtrar por estado">
                            <option value="">Todos los estados</option>
                            <option value="EN_REVISION">En revisión</option>
                            <option value="OBSERVADO">Observado</option>
                            <option value="APROBADO">Aprobado</option>
                            <option value="RECHAZADO">Rechazado</option>
                        </select>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Tesista</th>
                                <th>Expediente / Título</th>
                                <th>Etapa</th>
                                <th>Estado</th>
                                <th>Plazo restante</th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="juradoThesesList">
                            <tr>
                                <td colspan="6" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando expedientes asignados…
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

            <!-- Modal de Revisión Rápida con IA para jurados -->
            <div id="aiReviewModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="aiModalTitle">
                <div class="modal-panel max-w-3xl w-full max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
                    <div class="modal-header bg-gradient-to-r from-indigo-50 via-white to-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div class="flex items-center gap-3">
                            <div class="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shadow-sm">
                                <i data-lucide="sparkles" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h3 id="aiModalTitle" class="modal-title text-base font-bold text-slate-900">Revisión con IA</h3>
                                <p id="aiModalSubtitle" class="text-xs text-slate-500">Análisis normativo de estructura, similitud y probabilidad de aprobación</p>
                            </div>
                        </div>
                        <button type="button" class="modal-close text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition" onclick="closeAiModal()" aria-label="Cerrar modal">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>

                    <div id="aiModalBody" class="modal-body p-6 overflow-y-auto min-h-[320px]">
                        <!-- Renderizado dinámico de la revisión -->
                    </div>

                    <div class="modal-footer px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                        <span class="text-xs text-slate-500 flex items-center gap-1.5">
                            <i data-lucide="info" class="w-4 h-4 text-indigo-500"></i>
                            <span>Sugerencia orientativa (no reemplaza el dictamen académico del jurado)</span>
                        </span>
                        <div class="flex items-center gap-2" id="aiModalFooterActions">
                            <button type="button" class="btn btn-outline btn-sm" onclick="closeAiModal()">Cerrar</button>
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
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>
