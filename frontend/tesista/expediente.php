<?php
$page_title  = "Solicitar Trámite";
$module_name = "Mesa de Partes Virtual";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-4xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="flex items-start gap-3 min-w-0">
                    <div class="metric-icon bg-[#f0fdf4] text-[#14532d] shrink-0">
                        <i data-lucide="file-plus-2" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0">
                        <h1 class="page-title">Solicitud de ingreso de expediente</h1>
                    </div>
                </div>
            </div>

            <!-- Formulario -->
            <section class="card card-pad">
                <form id="requestForm" class="stack">

                    <div class="field">
                        <label for="reqTitle" class="label">Título propuesto de la tesis *</label>
                        <input type="text" id="reqTitle" class="input" required
                               placeholder="Ingrese el título del proyecto o informe de tesis">
                    </div>

                    <div class="form-grid">
                        <div class="field">
                            <label for="studentCodeInput" class="label">Código universitario *</label>
                            <input type="text" id="studentCodeInput" class="input bg-slate-100 text-slate-500" readonly>
                        </div>

                        <div class="field">
                            <label for="schoolInput" class="label">Escuela profesional</label>
                            <input type="text" id="schoolInput" class="input bg-slate-100 text-slate-500"
                                   value="Psicología" readonly>
                        </div>
                    </div>

                    <!-- Modalidad del proyecto de tesis -->
                    <div class="field">
                        <span class="label">Modalidad de presentación *</span>
                        <div class="grid sm:grid-cols-2 gap-3">
                            <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 cursor-pointer hover:bg-[#f0fdf4] has-[:checked]:border-[#15803d] has-[:checked]:bg-[#f0fdf4]">
                                <input type="radio" name="reqModality" value="INDIVIDUAL" class="mt-1" checked>
                                <span class="min-w-0">
                                    <span class="block text-sm font-semibold text-slate-900">Individual</span>
                                    <span class="block text-xs text-slate-500">Un solo tesista</span>
                                </span>
                            </label>
                            <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 cursor-pointer hover:bg-[#f0fdf4] has-[:checked]:border-[#15803d] has-[:checked]:bg-[#f0fdf4]">
                                <input type="radio" name="reqModality" value="GRUPAL" class="mt-1">
                                <span class="min-w-0">
                                    <span class="block text-sm font-semibold text-slate-900">Grupal</span>
                                    <span class="block text-xs text-slate-500">Dos tesistas</span>
                                </span>
                            </label>
                        </div>
                    </div>

                    <!-- Segundo tesista (solo visible en modalidad grupal) -->
                    <div id="coauthorFields" class="hidden rounded-lg border border-[#bbf7d0] bg-[#f0fdf4]/40 p-4 stack">
                        <p class="text-sm font-semibold text-slate-900 flex items-center gap-2">
                            <i data-lucide="user-plus" class="w-4 h-4 text-[#14532d]"></i>
                            Datos del segundo tesista
                        </p>
                        <div class="form-grid">
                            <div class="field">
                                <label for="coauthorCodeInput" class="label">Código universitario del segundo tesista *</label>
                                <input type="text" id="coauthorCodeInput" class="input"
                                       placeholder="Código registrado en el sistema" autocomplete="off">
                            </div>
                            <div class="field">
                                <label for="coauthorNameInput" class="label">Nombre del segundo tesista</label>
                                <input type="text" id="coauthorNameInput" class="input bg-slate-100 text-slate-500"
                                       readonly placeholder="Se completa automáticamente">
                            </div>
                        </div>
                    </div>

                    <div class="field">
                        <label for="reqNotes" class="label">Observaciones o mensaje a Secretaría</label>
                        <textarea id="reqNotes" class="textarea" rows="3"
                                  placeholder="Información adicional sobre la solicitud…"></textarea>
                    </div>

                    <!-- Adjuntos administrativos; el PDF de tesis se presenta después de la revisión. -->
                    <div class="stack">
                        <span class="label">Documentos obligatorios *</span>
                        <div class="stage-request-table-wrap" tabindex="0" role="region"
                             aria-label="Documentos obligatorios de la solicitud">
                            <table class="stage-request-table request-documents-table">
                                <thead>
                                    <tr>
                                        <th>Documento requerido</th>
                                        <th>Requisito</th>
                                        <th>Archivo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>
                                            <p class="text-xs font-semibold text-slate-800">Carta de aceptación del asesor</p>
                                            <p class="doc-card-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                                        </td>
                                        <td><span class="badge badge-danger">Obligatorio</span></td>
                                        <td>
                                            <div id="dropZoneCarta" class="request-doc-file-picker" tabindex="0" role="button"
                                                 aria-label="Seleccionar carta de aceptación del asesor">
                                                <i data-lucide="upload" class="w-3.5 h-3.5"></i><span>Elegir archivo</span>
                                            </div>
                                            <input type="file" id="reqCartaInput" class="request-doc-file-input"
                                                   accept=".pdf,.doc,.docx" required>
                                            <div id="cartaFileName" class="alert alert-success hidden request-doc-file-name">
                                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="cartaFileNameText"></span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <p class="text-xs font-semibold text-slate-800">Boleta de pago</p>
                                            <p class="doc-card-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                                        </td>
                                        <td><span class="badge badge-danger">Obligatorio</span></td>
                                        <td>
                                            <div id="dropZoneBoleta" class="request-doc-file-picker" tabindex="0" role="button"
                                                 aria-label="Seleccionar boleta de pago">
                                                <i data-lucide="upload" class="w-3.5 h-3.5"></i><span>Elegir archivo</span>
                                            </div>
                                            <input type="file" id="reqBoletaInput" class="request-doc-file-input"
                                                   accept=".pdf,.doc,.docx" required>
                                            <div id="boletaFileName" class="alert alert-success hidden request-doc-file-name">
                                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="boletaFileNameText"></span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <p class="text-xs font-semibold text-slate-800">FUT (Formulario Único de Trámite)</p>
                                            <p class="doc-card-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                                        </td>
                                        <td><span class="badge badge-danger">Obligatorio</span></td>
                                        <td>
                                            <div id="dropZoneFut" class="request-doc-file-picker" tabindex="0" role="button"
                                                 aria-label="Seleccionar FUT">
                                                <i data-lucide="upload" class="w-3.5 h-3.5"></i><span>Elegir archivo</span>
                                            </div>
                                            <input type="file" id="reqFutInput" class="request-doc-file-input"
                                                   accept=".pdf,.doc,.docx" required>
                                            <div id="futFileName" class="alert alert-success hidden request-doc-file-name">
                                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="futFileNameText"></span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <p class="text-xs font-semibold text-slate-800">Proyecto / tesis en PDF</p>
                                            <p class="doc-card-hint">Solo PDF · Máx. 20 MB</p>
                                        </td>
                                        <td><span class="badge badge-danger">Obligatorio</span></td>
                                        <td>
                                            <div id="dropZoneTesis" class="request-doc-file-picker" tabindex="0" role="button"
                                                 aria-label="Seleccionar el PDF del proyecto de tesis">
                                                <i data-lucide="upload" class="w-3.5 h-3.5"></i><span>Elegir archivo</span>
                                            </div>
                                            <input type="file" id="reqTesisInput" class="request-doc-file-input"
                                                   accept=".pdf,application/pdf" required>
                                            <div id="tesisFileName" class="alert alert-success hidden request-doc-file-name">
                                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="tesisFileNameText"></span>
                                            </div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <button type="submit" id="submitRequestBtn" class="btn btn-primary btn-block">
                        <i data-lucide="send" class="w-4 h-4"></i>
                        <span>Enviar solicitud a Secretaría</span>
                    </button>

                </form>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="tesista.js?v=<?php echo @filemtime(__DIR__ . '/tesista.js') ?: 1; ?>"></script>
