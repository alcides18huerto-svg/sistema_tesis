<?php
$page_title  = "Detalle del Expediente";
$module_name = "Portal del Jurado Evaluador";

if (empty($_GET['id'])) {
    $jury_target = 'detalle.php';
    include '../includes/jury-selector.php';
    return;
}

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<style>
    .stage-tabs { display: flex; gap: .5rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .stage-tab {
        display: inline-flex; align-items: center; gap: .375rem;
        padding: .5rem 1rem; border-radius: .5rem; font-size: .8125rem; font-weight: 600;
        border: 1px solid var(--border-soft); color: var(--c-slate-600);
        text-decoration: none; transition: all .15s;
    }
    .stage-tab:hover:not(.disabled) { background: var(--c-slate-50); }
    .stage-tab.active { background: var(--c-primary-light); color: var(--c-primary-dark); border-color: var(--c-primary); }
    .stage-tab.disabled { opacity: .4; cursor: not-allowed; pointer-events: none; }
    .detail-summary-grid { display: grid; grid-template-columns: 1fr; gap: 1.5rem; }
    .detail-content-panel { overflow: hidden; border: 1px solid var(--border-soft); border-radius: .875rem; background: #fff; }
    .detail-viewer { border: 0; border-radius: 0; box-shadow: none; }
    @media (max-width: 640px) {
        .detail-summary-grid { gap: 1.25rem; }
    }
</style>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado del expediente -->
            <div class="page-hero">
                <div class="row items-start gap-3 min-w-0">
                    <a href="listado.php" class="btn btn-outline btn-icon shrink-0" title="Volver a la bandeja">
                        <i data-lucide="arrow-left" width="17" height="17"></i>
                    </a>
                    <div class="min-w-0">
                        <div id="academicoBadge" class="mb-1"></div>
                        <p class="eyebrow" id="thesisExpId">Expediente</p>
                        <h1 class="page-title" id="thesisTitle">Cargando expediente…</h1>
                    </div>
                </div>

                <div class="row gap-2 shrink-0">
                    <span id="thesisCurrentStage"></span>
                    <button type="button" id="aiReviewBtn" class="btn btn-outline shrink-0 !text-indigo-600 !border-indigo-200 hover:!bg-indigo-50 font-semibold"
                            title="Revisar el expediente con inteligencia artificial">
                        <i data-lucide="sparkles" width="16" height="16" class="text-indigo-600"></i>
                        <span>Revisar con IA</span>
                    </button>
                    <a id="evalLinkHeader" href="evaluacion.php" class="btn btn-primary shrink-0">
                        <i data-lucide="file-check-2" width="16" height="16"></i>
                        <span>Registrar evaluación</span>
                    </a>
                </div>
            </div>


            <!-- Pestañas de Etapa -->
            <nav class="stage-tabs" id="stageTabs">
                <!-- Renderizado dinámico por jurado.js -->
            </nav>

            <!-- Plantilla Word + justificación del dictamen (visible en cada pestaña de etapa) -->
            <section id="justificacionPanel" class="panel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-check-2" width="17" height="17" style="color:var(--c-primary)"></i>
                        Informe firmado — justificación del dictamen
                    </div>
                </div>
                <div class="card-body stack">
                    <div class="field">
                        <label class="label">1. Descargar plantilla Word</label>
                        <button type="button" id="juryTemplateBtnDetalle" class="btn btn-outline btn-block">
                            <i data-lucide="download" width="16" height="16"></i>
                            <span>Descargar Word</span>
                        </button>
                    </div>
                    <div class="field">
                        <label class="label">2. Informe adjunto a esta etapa</label>
                        <div id="justificacionList" class="stack-sm">
                            <p class="text-muted" style="font-size:.75rem">Cargando…</p>
                        </div>
                    </div>
                    <a id="justificacionEvalLink" href="evaluacion.php" class="btn btn-primary btn-block">
                        <i data-lucide="send" width="16" height="16"></i>
                        <span>Registrar dictamen y subir justificación</span>
                    </a>
                </div>
            </section>

            <!-- Visor + panel de datos -->
            <div class="split-review" style="grid-template-columns:1fr">

                <!-- Visor documental -->
                <section class="card card-flush">
                    <div class="viewer-toolbar">
                        <div class="row gap-2 min-w-0">
                            <i data-lucide="file-text" width="16" height="16" style="color:#60a5fa"></i>
                            <span class="truncate text-xs font-semibold" id="docFileNameHeader">Sin documento registrado</span>
                        </div>
                        <div class="row gap-2 shrink-0">
                            <a id="docOpenLink" href="#" target="_blank"
                               class="btn btn-outline btn-sm is-disabled" style="background:transparent;border-color:#334155;color:#cbd5e1">
                                <i data-lucide="external-link" width="14" height="14"></i>
                                <span>Abrir</span>
                            </a>
                            <a id="docDownloadLink" href="#" download
                               class="btn btn-primary btn-sm is-disabled">
                                <i data-lucide="download" width="14" height="14"></i>
                                <span>Descargar</span>
                            </a>
                        </div>
                    </div>

                    <div class="viewer">
                        <div class="viewer-body">
                            <!-- Estado vacío -->
                            <div id="docPlaceholder" class="empty-state">
                                <div class="empty-icon"><i data-lucide="file-text" width="26" height="26"></i></div>
                                <p class="empty-title">Sin documento registrado</p>
                                <p class="empty-hint">Aún no se ha adjuntado el documento oficial para esta revisión.</p>
                            </div>
                            <!-- Contenido embebido (PDF / Word / carpeta) -->
                            <div id="docViewer" class="hidden viewer-body"></div>
                        </div>
                    </div>
                </section>
            </div>

            <!-- Análisis y resumen en un único bloque visual -->
            <div class="detail-content-panel">
            <!-- Revisión con IA (sugerencia, no bloquea la evaluación) -->
            <section id="aiReviewPanel" class="panel hidden detail-viewer">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="sparkles" width="17" height="17" style="color:var(--c-primary)"></i>
                        Revisión con IA
                        <span class="badge badge-neutral">Sugerencia</span>
                    </div>
                </div>
                <div class="card-body" id="aiReviewResults"></div>
            </section>

            <!-- Resumen unificado del expediente y su jurado -->
            <section class="panel detail-viewer">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="layout-dashboard" width="17" height="17" style="color:var(--c-primary)"></i>
                        Resumen del expediente
                    </div>
                </div>
                <div class="card-body detail-summary-grid">
                    <div>
                        <h2 class="text-xs font-bold uppercase tracking-wide text-muted" style="margin-bottom:.75rem">Información del expediente</h2>
                        <dl class="stack-sm" style="font-size:.8125rem">
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Estado</dt>
                                <dd id="thesisStatusBadge">—</dd>
                            </div>
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Unidad</dt>
                                <dd class="font-semibold">Posgrado · Facultad de Psicología</dd>
                            </div>
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Programa</dt>
                                <dd class="font-semibold" id="thesisProgram">—</dd>
                            </div>
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Fecha de envío</dt>
                                <dd class="font-semibold" id="thesisSubmissionDate">—</dd>
                            </div>
                            <div class="stack-xs" style="padding-top:.25rem">
                                <div class="row-between">
                                    <dt class="text-muted">Plazo restante</dt>
                                    <dd class="font-semibold" id="thesisDeadlineText">—</dd>
                                </div>
                                <div class="progress" id="thesisDeadlineBar"><span style="width:100%"></span></div>
                            </div>
                        </dl>
                    </div>
                </div>
            </section>

            <!-- Terna conformada: 3 titulares + 1 auxiliar + 1 auditor -->
            <section class="card card-pad" style="margin-top:1rem">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" class="w-4 h-4 text-slate-500"></i>
                        Terna conformada
                    </div>
                    <div id="jurySummary" class="flex flex-wrap items-center gap-1.5"></div>
                </div>
                <div class="card-body">
                    <ul id="juriesList" class="stack-sm">
                        <li class="text-muted text-center" style="font-size:.75rem;padding:.75rem">
                            <span class="spinner"></span> Cargando jurados…
                        </li>
                    </ul>
                </div>
            </section>
            </div>

            <a id="evalLinkBtn" href="evaluacion.php" class="btn btn-primary btn-block">
                <i data-lucide="edit-3" width="16" height="16"></i>
                <span>Registrar mi evaluación</span>
            </a>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../assets/vendor/jszip/jszip.min.js?v=<?php echo @filemtime(__DIR__ . '/../assets/vendor/jszip/jszip.min.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/academico.js?v=<?php echo @filemtime(__DIR__ . '/../js/academico.js') ?: 1; ?>"></script>
<script src="../js/terna-labels.js?v=<?php echo @filemtime(__DIR__ . '/../js/terna-labels.js') ?: 1; ?>"></script>
<script src="../js/document-viewer.js?v=<?php echo @filemtime(__DIR__ . '/../js/document-viewer.js') ?: 1; ?>"></script>
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>
