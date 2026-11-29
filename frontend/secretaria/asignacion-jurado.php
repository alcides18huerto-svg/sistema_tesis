<?php
$page_title  = "Asignación de Jurados";
$module_name = "Asignación de Jurados";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="row items-start gap-3 min-w-0">
                    <div class="btn-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark);border:1px solid #bfdbfe">
                        <i data-lucide="scale" width="18" height="18"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="eyebrow">Conformación del Jurado de Posgrado</p>
                        <h1 class="page-title">Asignar jurados a expediente</h1>
                    </div>
                </div>
            </div>


            <div class="panel overflow-hidden">
                <div class="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">

                <!-- Paso 1: Expediente -->
                <section class="border-b border-slate-200 lg:border-b-0 lg:border-r">
                    <div class="card-header">
                        <div class="section-title">
                            <span class="list-index">1</span>
                            Seleccionar expediente
                        </div>
                    </div>

                    <div class="card-body stack">
                        <div class="field">
                            <label for="thesisSelect" class="label">Expediente pendiente</label>
                            <select id="thesisSelect" class="select">
                                <option value="">Cargando expedientes…</option>
                            </select>
                        </div>

                        <div id="thesisInfo" class="alert alert-info">
                            <i data-lucide="info" width="16" height="16"></i>
                            <p>Sin selección</p>
                        </div>
                    </div>
                </section>

                <!-- Paso 2: Terna -->
                <section>
                    <div class="card-header">
                        <div class="section-title">
                            <span class="list-index">2</span>
                            Conformar el jurado evaluador
                        </div>
                    </div>

                    <div class="card-body stack">
                        <!-- Propuesta + inventario de especialistas (sin párrafos) -->
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" id="suggestCommitteeBtn" class="btn btn-outline">
                                <i data-lucide="dices" width="16" height="16"></i>
                                <span>Proponer jurado</span>
                            </button>
                            <div id="specialistCounts" class="flex flex-wrap items-center gap-1.5"
                                 aria-label="Especialistas disponibles por categoría">
                                <span class="badge badge-neutral">Cargando especialistas…</span>
                            </div>
                        </div>
                        <div id="committeeSuggestionInfo" class="hidden"></div>
                        <div class="field">
                            <label for="presidentSelect" class="label">
                                Presidente (Titular) <span class="text-danger">*</span>
                                <span class="badge badge-primary">Titular</span>
                            </label>
                            <select id="presidentSelect" class="select">
                                <option value="">Cargando jurados…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="secretarySelect" class="label">
                                Secretario (Titular) <span class="text-danger">*</span>
                                <span class="badge badge-primary">Titular</span>
                            </label>
                            <select id="secretarySelect" class="select">
                                <option value="">Cargando jurados…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="vocalSelect" class="label">
                                Vocal (Titular) <span class="text-danger">*</span>
                                <span class="badge badge-primary">Titular</span>
                            </label>
                            <select id="vocalSelect" class="select">
                                <option value="">Cargando jurados…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="auxiliarSelect" class="label">
                                Docente auxiliar <span class="text-danger">*</span>
                                <span class="badge badge-neutral">Complemento</span>
                            </label>
                            <select id="auxiliarSelect" class="select">
                                <option value="">Cargando jurados…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="auditorSelect" class="label">
                                Docente auditor <span class="text-danger">*</span>
                                <span class="badge badge-neutral">Complemento</span>
                            </label>
                            <select id="auditorSelect" class="select">
                                <option value="">Cargando jurados…</option>
                            </select>
                        </div>

                        <!-- Regla en una línea: el detalle normativo vive en el manual -->
                        <div class="flex items-center gap-2 text-[11px] text-slate-500">
                            <i data-lucide="check-circle-2" width="14" height="14" class="text-[#15803d] shrink-0"></i>
                            <span><strong>Regla SGC:</strong> 3 titulares (conformidad 3/3) + 1 auxiliar + 1 auditor.</span>
                        </div>

                        <button type="button" id="assignJuryBtn" class="btn btn-primary btn-block">
                            <i data-lucide="check-circle-2" width="16" height="16"></i>
                            <span>Confirmar asignación de jurado</span>
                        </button>
                    </div>
                </section>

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
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
