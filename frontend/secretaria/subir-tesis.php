<?php
$page_title  = "Registro Oficial de Tesis";
$module_name = "Registro y Subida Oficial";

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
                    <a href="expedientes.php" class="btn btn-outline btn-icon shrink-0" title="Volver">
                        <i data-lucide="arrow-left" width="17" height="17"></i>
                    </a>
                    <div class="min-w-0">
                        <p class="eyebrow">Mesa de partes</p>
                        <h1 class="page-title">Registro y subida oficial de tesis</h1>
                        <p class="page-subtitle">
                            Valide la solicitud del estudiante y suba el documento oficial al repositorio.
                        </p>
                    </div>
                </div>
            </div>

            <div class="split-review" style="grid-template-columns:1fr">

                <!-- Formulario -->
                <section class="card card-pad">
                    <form id="uploadThesisForm" class="stack">
                        <input type="hidden" id="thesisId" value="">

                        <!-- Paso 1 -->
                        <div>
                            <div class="section-title" style="border-bottom:1px solid var(--border-soft);padding-bottom:.625rem;margin-bottom:1rem">
                                <i data-lucide="user-check" width="16" height="16" style="color:var(--c-primary)"></i>
                                1. Datos del tesista y solicitud
                            </div>

                            <div class="stack-sm">
                                <div class="field">
                                    <label for="solicitudSelect" class="label">Cargar desde solicitud recibida</label>
                                    <select id="solicitudSelect" class="select">
                                        <option value="">— Seleccionar solicitud pendiente —</option>
                                    </select>
                                </div>

                                <div class="form-grid">
                                    <div class="field">
                                        <label for="studentCode" class="label">Código del estudiante *</label>
                                        <input type="text" id="studentCode" class="input" placeholder="Código registrado" required>
                                    </div>
                                    <div class="field">
                                        <label for="studentName" class="label">Nombres y apellidos *</label>
                                        <input type="text" id="studentName" class="input" placeholder="Nombres completos" required>
                                    </div>
                                </div>

                                <div class="form-grid">
                                    <div class="field">
                                        <label for="studentEmail" class="label">Correo institucional *</label>
                                        <input type="email" id="studentEmail" class="input" placeholder="usuario@unheval.edu.pe" required>
                                    </div>
                                    <div class="field">
                                        <label for="expedienteCode" class="label">N.º de expediente *</label>
                                        <input type="text" id="expedienteCode" class="input" placeholder="Ej: EXP-2026-001" required>
                                    </div>
                                </div>

                                <div class="form-grid">
                                    <div class="field">
                                        <label for="facultyInput" class="label">Facultad</label>
                                        <input type="text" id="facultyInput" name="faculty" class="input"
                                               placeholder="Ej. Facultad de Ing. Industrial y de Sistemas" required>
                                    </div>
                                    <div class="field">
                                        <label for="schoolInput" class="label">Escuela profesional</label>
                                        <input type="text" id="schoolInput" name="school" class="input"
                                               placeholder="Ej. Ingeniería de Sistemas" required>
                                    </div>
                                </div>

                                <div class="field">
                                    <label for="thesisTitle" class="label">Título oficial aprobado *</label>
                                    <textarea id="thesisTitle" class="textarea" rows="3"
                                              placeholder="Ingrese el título definitivo de la tesis" required></textarea>
                                </div>

                                <div class="field">
                                    <label for="advisorName" class="label">Docente asesor designado *</label>
                                    <input type="text" id="advisorName" class="input"
                                           placeholder="Dr. / Mg. Nombre del asesor" required>
                                </div>
                            </div>
                        </div>

                        <!-- Paso 2 -->
                        <div style="padding-top:1rem">
                            <div class="section-title" style="border-bottom:1px solid var(--border-soft);padding-bottom:.625rem;margin-bottom:1rem">
                                <i data-lucide="file-up" width="16" height="16" style="color:var(--c-primary)"></i>
                                2. Documento de tesis
                            </div>

                            <!-- El estudiante ya envió su tesis: no se vuelve a subir. -->
                            <div id="studentDocumentBox" class="alert alert-success hidden">
                                <i data-lucide="check-circle-2" width="16" height="16"></i>
                                <div class="min-w-0" style="flex:1">
                                    <p style="font-weight:600">Documento enviado por el estudiante</p>
                                    <p id="studentDocumentName" style="font-size:.8125rem">—</p>
                                    <p style="font-size:.75rem;opacity:.85">
                                        Ya está adjunto al expediente. No es necesario volver a subirlo;
                                        solo asigne la terna de jurados.
                                    </p>
                                    <button type="button" id="downloadSelectedBtn" class="btn btn-outline btn-sm"
                                            style="margin-top:.5rem">
                                        <i data-lucide="download" width="13" height="13"></i>
                                        <span>Descargar documento</span>
                                    </button>
                                </div>
                            </div>

                            <div id="officialUploadBox">
                                <div id="secretaryDropZone" class="dropzone" tabindex="0" role="button"
                                     aria-label="Seleccionar documento oficial de tesis">
                                    <div class="dropzone-icon">
                                        <i data-lucide="upload-cloud" width="24" height="24"></i>
                                    </div>
                                    <p class="dropzone-title">Haga clic o arrastre el documento oficial aquí</p>
                                    <p class="dropzone-hint">
                                        Solo formato PDF · Máx 20 MB ·
                                        Se genera hash SHA-256 de integridad
                                    </p>
                                    <input type="file" id="officialPdfInput" accept=".pdf,application/pdf">
                                </div>

                                <div id="secretaryFileName" class="alert alert-success hidden" style="margin-top:.75rem">
                                    <i data-lucide="check-circle-2" width="16" height="16"></i>
                                    <span id="fileNameText"></span>
                                </div>
                            </div>
                        </div>

                        <!-- Acciones -->
                        <div class="row gap-2 row-wrap" style="border-top:1px solid var(--border-soft);padding-top:1rem">
                            <button type="submit" id="uploadSubmitBtn" class="btn btn-primary flex-1">
                                <i data-lucide="save" width="16" height="16"></i>
                                <span>Guardar y registrar expediente</span>
                            </button>
                            <button type="button" id="resetFormBtn" class="btn btn-outline">
                                <i data-lucide="rotate-ccw" width="16" height="16"></i>
                                <span>Limpiar</span>
                            </button>
                        </div>
                    </form>
                </section>
            </div>

            <!-- Panel informativo -->
            <div class="grid grid-2">
                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="info" width="17" height="17" style="color:var(--c-primary)"></i>
                            Flujo de Secretaría
                        </div>
                    </div>
                    <div class="card-body">
                        <ol class="stack-sm" style="font-size:.8125rem;color:var(--c-slate-600);counter-reset:paso">
                            <li class="row items-start gap-2">
                                <span class="list-index">1</span>
                                <span>El alumno ingresa su solicitud de trámite por Mesa de Partes Virtual.</span>
                            </li>
                            <li class="row items-start gap-2">
                                <span class="list-index">2</span>
                                <span>El estudiante adjunta el PDF de su tesis en la misma solicitud.</span>
                            </li>
                            <li class="row items-start gap-2">
                                <span class="list-index">3</span>
                                <span>Secretaría revisa requisitos de egreso, comprobante de pago y el documento enviado.</span>
                            </li>
                            <li class="row items-start gap-2">
                                <span class="list-index">4</span>
                                <span>Secretaría valida el expediente (estado <strong>REGISTRADO</strong>) sin volver a subir el PDF.</span>
                            </li>
                            <li class="row items-start gap-2">
                                <span class="list-index">5</span>
                                <span>Se asigna la terna para iniciar los 15 días hábiles.</span>
                            </li>
                        </ol>
                    </div>
                </section>

                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="inbox" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Solicitudes pendientes
                            <span class="badge badge-warning" id="pendingRequestsBadge">0</span>
                        </div>
                        <a href="asignacion-jurado.php" class="btn btn-outline btn-sm">
                            <i data-lucide="scale" width="14" height="14"></i>
                            <span>Ir a jurados</span>
                        </a>
                    </div>
                    <div class="card-body">
                        <div id="pendingRequestsContainer" class="stack-sm">
                            <p class="text-muted text-center" style="font-size:.75rem;padding:.75rem">
                                <span class="spinner"></span> Cargando solicitudes…
                            </p>
                        </div>
                    </div>
                </section>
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
