<?php
$page_title  = "Detalle del Expediente";
$module_name = "Revisión de Tesis";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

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
                        <p class="eyebrow" id="thesisExpId">Expediente</p>
                        <h1 class="page-title" id="thesisTitle">Cargando expediente…</h1>
                        <p class="page-subtitle">
                            Tesista: <strong id="thesisAuthorName">—</strong>
                            · Código: <strong id="thesisStudentCode">—</strong>
                        </p>
                    </div>
                </div>

                <div class="row gap-2 shrink-0">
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

            <!-- Panel inferior: información + jurado -->
            <div class="grid grid-2">

                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="info" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Información del expediente
                        </div>
                    </div>
                    <div class="card-body">
                        <dl class="stack-sm" style="font-size:.8125rem">
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Estado</dt>
                                <dd id="thesisStatusBadge">—</dd>
                            </div>
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Facultad</dt>
                                <dd class="font-semibold">FIIS · UNHEVAL</dd>
                            </div>
                            <div class="row-between" style="padding-bottom:.5rem;border-bottom:1px solid var(--border-soft)">
                                <dt class="text-muted">Escuela</dt>
                                <dd class="font-semibold">Ingeniería de Sistemas</dd>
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
                </section>

                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="users-2" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Jurado evaluador asignado
                        </div>
                    </div>
                    <div class="card-body">
                        <ul id="juriesList" class="stack-sm">
                            <li class="text-muted text-center" style="font-size:.75rem;padding:.5rem">
                                <span class="spinner"></span> Cargando jurado…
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
<script src="../js/document-viewer.js?v=<?php echo @filemtime(__DIR__ . '/../js/document-viewer.js') ?: 1; ?>"></script>
<script src="jurado.js?v=<?php echo @filemtime(__DIR__ . '/jurado.js') ?: 1; ?>"></script>
