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
                        <p class="eyebrow">Conformación de terna</p>
                        <h1 class="page-title">Asignar jurados a expediente</h1>
                        <p class="page-subtitle">
                            Designe la terna evaluadora para iniciar el periodo formal de revisión.
                            Los <strong>principales</strong> siempre revisan; el <strong>auxiliar</strong> y el
                            <strong>auditor</strong> se eligen al azar.
                        </p>
                    </div>
                </div>
            </div>

            <div class="grid grid-2">

                <!-- Paso 1: Expediente -->
                <section class="panel">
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
                            <p>Seleccione un expediente para visualizar sus detalles.</p>
                        </div>
                    </div>
                </section>

                <!-- Paso 2: Terna -->
                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <span class="list-index">2</span>
                            Designar la terna (3 principales + auxiliar + auditor)
                        </div>
                    </div>

                    <div class="card-body stack">
                        <button type="button" id="suggestCommitteeBtn" class="btn btn-outline btn-block">
                            <i data-lucide="dices" width="16" height="16"></i>
                            <span>Proponer terna automáticamente</span>
                        </button>
                        <div id="committeeSuggestionInfo" class="hidden"></div>
                        <div class="field">
                            <label for="presidentSelect" class="label">
                                Presidente <span class="text-danger">*</span>
                            </label>
                            <select id="presidentSelect" class="select">
                                <option value="">Cargando docentes…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="secretarySelect" class="label">
                                Secretario <span class="text-danger">*</span>
                            </label>
                            <select id="secretarySelect" class="select">
                                <option value="">Cargando docentes…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="vocalSelect" class="label">
                                Vocal <span class="text-danger">*</span>
                            </label>
                            <select id="vocalSelect" class="select">
                                <option value="">Cargando docentes…</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for="auxiliarSelect" class="label">
                                Asesor (docente auxiliar) <span class="text-danger">*</span>
                            </label>
                            <select id="auxiliarSelect" class="select">
                                <option value="">Cargando docentes…</option>
                            </select>
                            <span class="text-muted" style="font-size:.72rem">Se propone al azar entre los auxiliares.</span>
                        </div>

                        <div class="field">
                            <label for="auditorSelect" class="label">
                                Auditor (docente auditor) <span class="text-danger">*</span>
                            </label>
                            <select id="auditorSelect" class="select">
                                <option value="">Cargando docentes…</option>
                            </select>
                            <span class="text-muted" style="font-size:.72rem">Se propone al azar entre los auditores.</span>
                        </div>

                        <div class="alert alert-warning">
                            <i data-lucide="clock" width="16" height="16"></i>
                            <p>
                                <strong>Aviso:</strong> los roles Presidente, Secretario y Vocal deben ser
                                <strong>docentes principales</strong> (siempre revisan). El <strong>asesor</strong> debe ser
                                auxiliar y el <strong>auditor</strong> debe ser auditor; ambos se eligen al azar.
                                Al confirmar iniciará el cómputo de <strong>15 días hábiles</strong> y todos serán notificados.
                            </p>
                        </div>

                        <button type="button" id="assignJuryBtn" class="btn btn-primary btn-block">
                            <i data-lucide="check-circle-2" width="16" height="16"></i>
                            <span>Confirmar asignación</span>
                        </button>
                    </div>
                </section>

            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
