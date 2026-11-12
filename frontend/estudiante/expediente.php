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
                    <div class="metric-icon bg-blue-50 text-blue-600 shrink-0">
                        <i data-lucide="file-plus-2" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="eyebrow">Mesa de partes virtual</p>
                        <h1 class="page-title">Solicitud de ingreso de expediente</h1>
                        <p class="page-subtitle">
                            Envía tu solicitud formal para que <strong>Secretaría Académica</strong>
                            valide tus requisitos y registre oficialmente tu tesis.
                        </p>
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
                                   value="Ingeniería de Sistemas" readonly>
                        </div>
                    </div>

                    <!-- Modalidad del proyecto de tesis -->
                    <div class="field">
                        <span class="label">Modalidad de presentación *</span>
                        <div class="grid sm:grid-cols-2 gap-3">
                            <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 cursor-pointer hover:bg-blue-50 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50">
                                <input type="radio" name="reqModality" value="INDIVIDUAL" class="mt-1" checked>
                                <span class="min-w-0">
                                    <span class="block text-sm font-semibold text-slate-900">Individual</span>
                                    <span class="block text-xs text-slate-500">Un solo tesista</span>
                                </span>
                            </label>
                            <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 cursor-pointer hover:bg-blue-50 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50">
                                <input type="radio" name="reqModality" value="GRUPAL" class="mt-1">
                                <span class="min-w-0">
                                    <span class="block text-sm font-semibold text-slate-900">Grupal</span>
                                    <span class="block text-xs text-slate-500">Dos tesistas</span>
                                </span>
                            </label>
                        </div>
                    </div>

                    <!-- Segundo tesista (solo visible en modalidad grupal) -->
                    <div id="coauthorFields" class="hidden rounded-lg border border-blue-200 bg-blue-50/40 p-4 stack">
                        <p class="text-sm font-semibold text-slate-900 flex items-center gap-2">
                            <i data-lucide="user-plus" class="w-4 h-4 text-blue-600"></i>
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
                        <p class="text-xs text-slate-500">
                            El segundo tesista debe estar registrado en el sistema. Sus datos se
                            vincularán a este expediente como coautor, sin mezclarse con los suyos.
                        </p>
                    </div>

                    <div class="field">
                        <label for="reqLetterNumber" class="label">Número de carta *</label>
                        <input type="text" id="reqLetterNumber" class="input" required
                               placeholder="Ej: CARTA-2026-004521">
                    </div>

                    <div class="field">
                        <label for="reqNotes" class="label">Observaciones o mensaje a Secretaría</label>
                        <textarea id="reqNotes" class="textarea" rows="3"
                                  placeholder="Información adicional sobre la solicitud…"></textarea>
                    </div>

                    <!-- Adjuntos obligatorios: PDF o Word -->
                    <div class="stack">
                        <span class="label">Documentos obligatorios (PDF o Word) *</span>
                        <p class="text-xs text-slate-500 -mt-2">
                            Adjunte los tres documentos. Formatos aceptados: PDF, DOC y DOCX · Máx 20 MB c/u.
                        </p>

                        <div class="field">
                            <span class="label text-xs">Carta de aceptación del proyecto de tesis *</span>
                            <div id="dropZoneCarta" class="dropzone" tabindex="0" role="button"
                                 aria-label="Seleccionar carta de aceptación">
                                <div class="dropzone-icon"><i data-lucide="file-check-2" class="w-5 h-5"></i></div>
                                <p class="dropzone-title">Carta de aceptación</p>
                                <p class="dropzone-hint">PDF, DOC o DOCX</p>
                                <input type="file" id="reqCartaInput" accept=".pdf,.doc,.docx" required>
                            </div>
                            <div id="cartaFileName" class="alert alert-success hidden" style="margin-top:.5rem">
                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="cartaFileNameText"></span>
                            </div>
                        </div>

                        <div class="field">
                            <span class="label text-xs">Boleta de pago *</span>
                            <div id="dropZoneBoleta" class="dropzone" tabindex="0" role="button"
                                 aria-label="Seleccionar boleta de pago">
                                <div class="dropzone-icon"><i data-lucide="receipt" class="w-5 h-5"></i></div>
                                <p class="dropzone-title">Boleta de pago</p>
                                <p class="dropzone-hint">PDF, DOC o DOCX</p>
                                <input type="file" id="reqBoletaInput" accept=".pdf,.doc,.docx" required>
                            </div>
                            <div id="boletaFileName" class="alert alert-success hidden" style="margin-top:.5rem">
                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="boletaFileNameText"></span>
                            </div>
                        </div>

                        <div class="field">
                            <span class="label text-xs">FUT (Formulario Único de Trámite) *</span>
                            <div id="dropZoneFut" class="dropzone" tabindex="0" role="button"
                                 aria-label="Seleccionar FUT">
                                <div class="dropzone-icon"><i data-lucide="file-signature" class="w-5 h-5"></i></div>
                                <p class="dropzone-title">FUT</p>
                                <p class="dropzone-hint">PDF, DOC o DOCX</p>
                                <input type="file" id="reqFutInput" accept=".pdf,.doc,.docx" required>
                            </div>
                            <div id="futFileName" class="alert alert-success hidden" style="margin-top:.5rem">
                                <i data-lucide="check-circle-2" class="w-4 h-4"></i><span id="futFileNameText"></span>
                            </div>
                        </div>
                    </div>

                    <div class="alert alert-info">
                        <i data-lucide="info" class="w-5 h-5"></i>
                        <p>
                            <strong>Nota normativa:</strong> la solicitud se envía con la carta de aceptación,
                            la boleta de pago y el FUT. Secretaría Académica revisará los requisitos y
                            procederá con la designación del docente asesor y la asignación de la terna de jurados.
                        </p>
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
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="estudiante.js?v=<?php echo @filemtime(__DIR__ . '/estudiante.js') ?: 1; ?>"></script>
