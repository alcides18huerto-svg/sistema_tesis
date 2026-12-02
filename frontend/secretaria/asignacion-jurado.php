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
                        <h1 class="page-title">Asignar jurados a expediente</h1>
                        <p class="page-subtitle">Conforma la terna evaluadora del expediente. Esta asignación conecta a Secretaría con el jurado y habilita la evaluación del tesista.</p>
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
                        <!-- La propuesta solo sugiere docentes; los cargos se definen manualmente. -->
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" id="suggestCommitteeBtn" class="btn btn-outline">
                                <i data-lucide="dices" width="16" height="16"></i>
                                <span>Sugerir docentes</span>
                            </button>
                            <div id="specialistCounts" class="flex flex-wrap items-center gap-1.5"
                                 aria-label="Jurados disponibles">
                                <span class="badge badge-neutral">Cargando jurados…</span>
                            </div>
                        </div>
                        <div id="committeeSuggestionInfo" class="hidden"></div>
                        <div class="alert alert-info">
                            <i data-lucide="pen-line" width="16" height="16"></i>
                            <p>Seleccione cada docente y asigne su cargo manualmente. El orden de la lista no asigna roles.</p>
                        </div>

                        <div id="juryAssignmentRows" class="stack">
                            <div class="grid sm:grid-cols-2 gap-3">
                                <div class="field">
                                    <label for="juryMember1" class="label">Integrante 1 <span class="text-danger">*</span></label>
                                    <select id="juryMember1" class="select" data-jury-teacher><option value="">Cargando jurados…</option></select>
                                </div>
                                <div class="field">
                                    <label for="juryRole1" class="label">Cargo manual <span class="text-danger">*</span></label>
                                    <select id="juryRole1" class="select" data-jury-role>
                                        <option value="">— Seleccione cargo —</option>
                                        <option value="PRESIDENTE">Presidente</option>
                                        <option value="SECRETARIO">Secretario</option>
                                        <option value="VOCAL">Vocal</option>
                                        <option value="ACCESITARIO_1">Accesitario 1 (en reserva)</option>
                                        <option value="ACCESITARIO_2">Accesitario 2 (en reserva)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="grid sm:grid-cols-2 gap-3">
                                <div class="field">
                                    <label for="juryMember2" class="label">Integrante 2 <span class="text-danger">*</span></label>
                                    <select id="juryMember2" class="select" data-jury-teacher><option value="">Cargando jurados…</option></select>
                                </div>
                                <div class="field">
                                    <label for="juryRole2" class="label">Cargo manual <span class="text-danger">*</span></label>
                                    <select id="juryRole2" class="select" data-jury-role>
                                        <option value="">— Seleccione cargo —</option>
                                        <option value="PRESIDENTE">Presidente</option>
                                        <option value="SECRETARIO">Secretario</option>
                                        <option value="VOCAL">Vocal</option>
                                        <option value="ACCESITARIO_1">Accesitario 1 (en reserva)</option>
                                        <option value="ACCESITARIO_2">Accesitario 2 (en reserva)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="grid sm:grid-cols-2 gap-3">
                                <div class="field">
                                    <label for="juryMember3" class="label">Integrante 3 <span class="text-danger">*</span></label>
                                    <select id="juryMember3" class="select" data-jury-teacher><option value="">Cargando jurados…</option></select>
                                </div>
                                <div class="field">
                                    <label for="juryRole3" class="label">Cargo manual <span class="text-danger">*</span></label>
                                    <select id="juryRole3" class="select" data-jury-role>
                                        <option value="">— Seleccione cargo —</option>
                                        <option value="PRESIDENTE">Presidente</option>
                                        <option value="SECRETARIO">Secretario</option>
                                        <option value="VOCAL">Vocal</option>
                                        <option value="ACCESITARIO_1">Accesitario 1 (en reserva)</option>
                                        <option value="ACCESITARIO_2">Accesitario 2 (en reserva)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="grid sm:grid-cols-2 gap-3">
                                <div class="field">
                                    <label for="juryMember4" class="label">Integrante 4 <span class="text-danger">*</span></label>
                                    <select id="juryMember4" class="select" data-jury-teacher><option value="">Cargando jurados…</option></select>
                                </div>
                                <div class="field">
                                    <label for="juryRole4" class="label">Cargo manual <span class="text-danger">*</span></label>
                                    <select id="juryRole4" class="select" data-jury-role>
                                        <option value="">— Seleccione cargo —</option>
                                        <option value="PRESIDENTE">Presidente</option>
                                        <option value="SECRETARIO">Secretario</option>
                                        <option value="VOCAL">Vocal</option>
                                        <option value="ACCESITARIO_1">Accesitario 1 (en reserva)</option>
                                        <option value="ACCESITARIO_2">Accesitario 2 (en reserva)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="grid sm:grid-cols-2 gap-3">
                                <div class="field">
                                    <label for="juryMember5" class="label">Integrante 5 <span class="text-danger">*</span></label>
                                    <select id="juryMember5" class="select" data-jury-teacher><option value="">Cargando jurados…</option></select>
                                </div>
                                <div class="field">
                                    <label for="juryRole5" class="label">Cargo manual <span class="text-danger">*</span></label>
                                    <select id="juryRole5" class="select" data-jury-role>
                                        <option value="">— Seleccione cargo —</option>
                                        <option value="PRESIDENTE">Presidente</option>
                                        <option value="SECRETARIO">Secretario</option>
                                        <option value="VOCAL">Vocal</option>
                                        <option value="ACCESITARIO_1">Accesitario 1 (en reserva)</option>
                                        <option value="ACCESITARIO_2">Accesitario 2 (en reserva)</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <!-- Regla en una línea: el detalle normativo vive en el manual -->
                        <div class="flex items-center gap-2 text-[11px] text-slate-500">
                            <i data-lucide="check-circle-2" width="14" height="14" class="text-[#15803d] shrink-0"></i>
                            <span><strong>Conformación:</strong> Presidente, Secretario, Vocal, Accesitario 1 y Accesitario 2. Los accesitarios esperan la autorización de Secretaría para revisar archivos.</span>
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
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
