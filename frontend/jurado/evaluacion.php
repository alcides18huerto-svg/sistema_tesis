<?php
$page_title  = "Dictamen de Evaluación";
$module_name = "Formulario de Evaluación";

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
                    <a href="listado.php" class="btn btn-outline btn-icon shrink-0" title="Volver a la bandeja">
                        <i data-lucide="arrow-left" width="17" height="17"></i>
                    </a>
                    <div class="min-w-0">
                        <p class="eyebrow" id="evalExpId">Expediente</p>
                        <h1 class="page-title">Dictamen de evaluación</h1>
                        <p class="page-subtitle">
                            Tesista: <strong id="evalAuthorName">—</strong>
                        </p>
                    </div>
                </div>

                <div class="row gap-2 shrink-0">
                    <button type="button" id="aiReviewBtn" class="btn btn-outline shrink-0 !text-indigo-600 !border-indigo-200 hover:!bg-indigo-50 font-semibold"
                            title="Revisar el expediente con inteligencia artificial">
                        <i data-lucide="sparkles" width="16" height="16" class="text-indigo-600"></i>
                        <span>Revisar con IA</span>
                    </button>
                    <a id="evalDocLink" href="detalle.php" class="btn btn-outline shrink-0">
                        <i data-lucide="file-text" width="16" height="16"></i>
                        <span>Ver documento</span>
                    </a>
                </div>
            </div>

            <!-- Dos columnas: observaciones | dictamen -->
            <div class="split-review">

                <!-- Observaciones -->
                <section class="panel" style="min-height:34rem">
                    <div class="card-header">
                        <div>
                            <div class="section-title">
                                <i data-lucide="list-checks" width="17" height="17" style="color:var(--c-primary)"></i>
                                Observaciones de revisión
                                <span class="badge badge-neutral" id="obsCount">0</span>
                            </div>
                            <p class="page-subtitle">Registre las correcciones detectadas durante la lectura.</p>
                        </div>
                    </div>

                    <div class="card-body stack-sm" style="padding-bottom:.5rem">
                        <div class="input-group">
                            <input type="text" id="obsInput" class="input"
                                   placeholder="Descripción de la observación…" aria-label="Descripción">
                            <input type="number" id="obsPage" class="input input-sm"
                                   placeholder="Pág." min="1" aria-label="Número de página">
                            <button type="button" id="addObsBtn" class="btn btn-primary shrink-0">
                                <i data-lucide="plus" width="15" height="15"></i>
                                <span>Agregar</span>
                            </button>
                        </div>
                    </div>

                    <div class="card-body" style="padding-top:.5rem;flex:1;min-height:0;overflow-y:auto">
                        <ul id="obsList" class="stack-sm"></ul>
                        <div id="obsEmptyState" class="empty-state">
                            <div class="empty-icon"><i data-lucide="clipboard-list" width="24" height="24"></i></div>
                            <p class="empty-title">Aún no hay observaciones</p>
                            <p class="empty-hint">Agregue las correcciones que encuentre para notificar al tesista.</p>
                        </div>
                    </div>
                </section>

                <!-- Dictamen -->
                <section class="panel" style="min-height:34rem">
                    <div class="card-header">
                        <div>
                            <div class="section-title">
                                <i data-lucide="clipboard-check" width="17" height="17" style="color:var(--c-primary)"></i>
                                Dictamen del jurado
                            </div>
                            <p class="page-subtitle">Seleccione el veredicto oficial del expediente.</p>
                        </div>
                    </div>

                    <div class="card-body stack">
                        <div class="field">
                            <label class="label">Resultado de la evaluación</label>
                            <div class="grid grid-3" style="gap:.5rem">
                                <label class="radio-card" data-tone="success">
                                    <input type="radio" name="result" value="APROBADO">
                                    <i data-lucide="check" width="14" height="14"></i>
                                    <span>Aprobado</span>
                                </label>
                                <label class="radio-card" data-tone="warning">
                                    <input type="radio" name="result" value="OBSERVADO" checked>
                                    <i data-lucide="alert-triangle" width="14" height="14"></i>
                                    <span>Observado</span>
                                </label>
                                <label class="radio-card" data-tone="danger">
                                    <input type="radio" name="result" value="RECHAZADO">
                                    <i data-lucide="x" width="14" height="14"></i>
                                    <span>Rechazado</span>
                                </label>
                            </div>
                        </div>

                        <div class="field">
                            <label class="label" for="comments">Comentarios generales</label>
                            <textarea id="comments" class="textarea" rows="4"
                                placeholder="Escriba sus comentarios y recomendaciones generales para el tesista…"></textarea>
                        </div>

                        <div class="alert alert-warning">
                            <i data-lucide="alert-circle" width="16" height="16"></i>
                            <p>
                                <strong>Importante:</strong> una vez enviado el dictamen, la decisión
                                quedará registrada formalmente y no podrá ser modificada.
                            </p>
                        </div>

                        <button type="button" id="btnSubmitEval" class="btn btn-primary btn-block" style="margin-top:auto">
                            <i data-lucide="send" width="16" height="16"></i>
                            <span>Enviar dictamen final</span>
                        </button>
                    </div>
                </section>

            </div>

            <!-- Revisión con IA (sugerencia, no bloquea la evaluación) -->
            <section id="aiReviewPanel" class="panel hidden">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="sparkles" width="17" height="17" style="color:var(--c-primary)"></i>
                        Revisión con IA
                        <span class="badge badge-neutral">Sugerencia</span>
                    </div>
                    <p class="page-subtitle">Análisis automático del expediente: estructura, similitud y predicción.</p>
                </div>
                <div class="card-body" id="aiReviewResults"></div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>
