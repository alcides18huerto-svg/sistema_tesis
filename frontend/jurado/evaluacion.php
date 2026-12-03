<?php
$page_title  = "Dictamen de Evaluación";
$module_name = "Portal del Jurado Evaluador";

if (empty($_GET['id'])) {
    $jury_target = 'evaluacion.php';
    include '../includes/jury-selector.php';
    return;
}

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<style>
    .jury-eval-grid { display: grid; gap: 1rem; overflow: visible; background: transparent; }
    .jury-eval-grid > .panel { min-width: 0; border: 0; border-radius: 0; box-shadow: none; }
</style>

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
                        <div id="academicoBadge" class="mb-1"></div>
                        <div class="row gap-2 items-center" style="margin-bottom:.25rem">
                            <span id="evalStageLabel"></span>
                        </div>
                        <h1 class="page-title" id="evalStageTitle">Dictamen de evaluación</h1>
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


            <!-- Informe firmado, rúbrica y dictamen agrupados en un solo panel -->
            <div class="split-review jury-eval-grid">

                <!-- Informe firmado de la etapa -->
                <section id="signedReportPanel" class="panel" style="min-height:34rem">
                    <div class="card-header">
                        <div>
                            <div class="section-title">
                                <i data-lucide="file-check-2" width="17" height="17" style="color:var(--c-primary)"></i>
                                Informe de esta etapa firmado (PDF)
                            </div>
                        </div>
                    </div>

                    <div class="card-body stack">
                        <div class="field">
                            <label class="label">1. Descargar plantilla Word</label>
                            <button type="button" id="juryTemplateBtn" class="btn btn-outline btn-block">
                                <i data-lucide="download" width="16" height="16"></i>
                                <span>Descargar Word</span>
                            </button>
                        </div>

                        <div class="field">
                            <label class="label" for="signedReportFile">2. Subir informe firmado (PDF o Word)</label>
                            <input type="file" id="signedReportFile" class="input"
                                   accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document">
                        </div>

                        <div class="alert alert-info">
                            <i data-lucide="info" width="16" height="16"></i>
                            <p id="signedReportStatus">No hay informe adjunto.</p>
                        </div>

                        <div class="field">
                            <label class="label">3. Justificaciones registradas en esta etapa</label>
                            <div id="signedReportList" class="stack-sm">
                                <p class="text-muted" style="font-size:.75rem">Cargando…</p>
                            </div>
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
                            <label class="label" for="obsInput">
                                Observaciones preliminares
                                <span id="obsCount" class="badge badge-neutral">0</span>
                            </label>
                            <textarea id="obsInput" class="textarea" rows="3"
                                      placeholder="Detalle la corrección que debe realizarse…"></textarea>
                            <div class="row gap-2 row-wrap">
                                <input type="number" id="obsPage" class="input" min="1" step="1"
                                       aria-label="Página observada" placeholder="Página (opcional)" style="max-width:12rem">
                                <button type="button" id="addObsBtn" class="btn btn-outline btn-sm">
                                    <i data-lucide="plus" width="14" height="14"></i>
                                    <span>Guardar observación</span>
                                </button>
                            </div>
                            <p class="text-xs text-slate-500">
                                Guardar una observación no envía el dictamen. Puede registrar varias y luego finalizar la revisión.
                                Solo puede eliminar notas preliminares del ciclo actual.
                            </p>
                            <p id="obsEmptyState" class="text-xs text-slate-500">No hay observaciones registradas.</p>
                            <ul id="obsList" class="stack-sm"></ul>
                        </div>

                        <div class="field">
                            <label class="label" for="comments">Comentarios generales <span class="text-muted" style="font-weight:400">(opcional)</span></label>
                            <textarea id="comments" class="textarea" rows="4"
                                placeholder="Escriba sus comentarios y recomendaciones generales para el tesista…"></textarea>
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
                </div>
                <div class="card-body" id="aiReviewResults"></div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/academico.js?v=<?php echo @filemtime(__DIR__ . '/../js/academico.js') ?: 1; ?>"></script>
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>

<script>
// Auto-calculate rubric average
document.querySelectorAll('.rubric-input').forEach(input => {
    input.addEventListener('input', () => {
        const d = Number(document.getElementById('rubric_dominio')?.value || 0);
        const m = Number(document.getElementById('rubric_metodologia')?.value || 0);
        const f = Number(document.getElementById('rubric_defensa')?.value || 0);
        const count = [d, m, f].filter(v => v > 0).length;
        const total = document.getElementById('rubric_total');
        if (total) total.textContent = count > 0 ? ((d + m + f) / count).toFixed(1) : '—';
    });
});
</script>
