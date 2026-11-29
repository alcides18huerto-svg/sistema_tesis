<?php
$page_title  = "Mis tesis asignadas";
$module_name = "Portal del Jurado Evaluador";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-5 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Evaluación académica</p>
                    <h1 class="page-title">Mis tesis asignadas</h1>
                </div>
            </div>


            <!-- Indicadores -->
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div class="card p-4">
                    <p class="eyebrow">Asignadas</p>
                    <p class="text-2xl font-black text-slate-900" id="kpiTotal">—</p>
                </div>
                <div class="card p-4">
                    <p class="eyebrow">En plazo</p>
                    <p class="text-2xl font-black text-emerald-600" id="kpiOk">—</p>
                </div>
                <div class="card p-4 col-span-2 sm:col-span-1">
                    <p class="eyebrow">Por vencer</p>
                    <p class="text-2xl font-black text-red-600" id="kpiRisk">—</p>
                </div>
            </div>

            <!-- Bandeja -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="inbox" class="w-4 h-4 text-slate-500"></i>
                        Tesis por evaluar
                        <span class="badge badge-neutral" id="juradoCount">0</span>
                    </div>
                    <div class="row gap-2 row-wrap">
                        <input type="search" id="searchInput" class="input" style="min-width:14rem"
                               placeholder="Buscar por tesista o título…" aria-label="Buscar expedientes">
                        <select id="stageFilter" class="select" style="width:auto" aria-label="Filtrar por etapa">
                            <option value="">Todas las etapas</option>
                            <option value="PROYECTO">1. Proyecto</option>
                            <option value="BORRADOR">2. Borrador</option>
                            <option value="SUSTENTACION">3. Sustentación</option>
                        </select>
                        <select id="lineFilter" class="select" style="width:auto" aria-label="Filtrar por línea académica">
                            <option value="">Todas las líneas</option>
                            <option value="M2.1">M2.1 · Maestría/Doctorado</option>
                            <option value="M2.2">M2.2 · Segunda Especialidad</option>
                        </select>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="table is-compact">
                        <thead>
                            <tr>
                                <th>Expediente / Tesista</th>
                                <th>Título</th>
                                <th>Etapa</th>
                                <th>Estado</th>
                                <th>Plazo (días hábiles)</th>
                                <th>Terna asignada <span class="text-muted" style="font-size:9px">(una sola vez · 3 etapas)</span></th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="juradoThesesList">
                            <tr>
                                <td colspan="7" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando expedientes asignados…
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

            <!-- Revisión con IA (ayuda a la revisión del sistema) -->
            <div id="aiReviewModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="aiModalTitle">
                <div class="modal-panel max-w-3xl w-full max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
                    <div class="modal-header bg-gradient-to-r from-indigo-50 via-white to-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div class="flex items-center gap-3">
                            <div class="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shadow-sm">
                                <i data-lucide="sparkles" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h3 id="aiModalTitle" class="modal-title text-base font-bold text-slate-900">Revisión con IA</h3>
                            </div>
                        </div>
                        <button type="button" class="modal-close text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition" onclick="closeAiModal()" aria-label="Cerrar modal">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>
                    <div id="aiModalBody" class="modal-body p-6 overflow-y-auto min-h-[320px]"></div>
                    <div class="modal-footer px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                        <span class="text-xs text-slate-500 flex items-center gap-1.5">
                            <i data-lucide="info" class="w-4 h-4 text-indigo-500"></i>
                            <span>Sugerencia orientativa (no reemplaza su dictamen académico)</span>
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
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/academico.js?v=<?php echo @filemtime(__DIR__ . '/../js/academico.js') ?: 1; ?>"></script>
<script src="../js/terna-labels.js?v=<?php echo @filemtime(__DIR__ . '/../js/terna-labels.js') ?: 1; ?>"></script>
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>
