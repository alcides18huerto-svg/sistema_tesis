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
                            <label for="studentCodeInput" class="label">Código universitario</label>
                            <input type="text" id="studentCodeInput" class="input bg-slate-100 text-slate-500" readonly>
                        </div>

                        <div class="field">
                            <label for="schoolInput" class="label">Escuela profesional</label>
                            <input type="text" id="schoolInput" class="input bg-slate-100 text-slate-500"
                                   value="Ingeniería de Sistemas" readonly>
                        </div>
                    </div>

                    <div class="field">
                        <label for="reqFut" class="label">N.º de recibo / FUT *</label>
                        <input type="text" id="reqFut" class="input" required
                               placeholder="Ej: FUT-2026-004521">
                    </div>

                    <div class="field">
                        <label for="reqNotes" class="label">Observaciones o mensaje a Secretaría</label>
                        <textarea id="reqNotes" class="textarea" rows="3"
                                  placeholder="Información adicional sobre la solicitud…"></textarea>
                    </div>

                    <!-- Adjunto obligatorio: el expediente solo acepta PDF -->
                    <div class="field">
                        <span class="label">Documento de tesis (PDF) *</span>
                        <div id="studentDropZone" class="dropzone" tabindex="0" role="button"
                             aria-label="Seleccionar el PDF de la tesis">
                            <div class="dropzone-icon">
                                <i data-lucide="upload-cloud" class="w-6 h-6"></i>
                            </div>
                            <p class="dropzone-title">Haga clic o arrastre aquí su tesis en PDF</p>
                            <p class="dropzone-hint">
                                Solo formato PDF · Máx 20 MB · Requisito obligatorio para enviar la solicitud
                            </p>
                            <input type="file" id="reqPdfInput" accept=".pdf,application/pdf" required>
                        </div>
                        <div id="reqFileName" class="alert alert-success hidden" style="margin-top:.75rem">
                            <i data-lucide="check-circle-2" class="w-4 h-4"></i>
                            <span id="reqFileNameText"></span>
                        </div>
                    </div>

                    <div class="alert alert-info">
                        <i data-lucide="info" class="w-5 h-5"></i>
                        <p>
                            <strong>Nota normativa:</strong> la solicitud se envía junto con el PDF de la tesis.
                            Secretaría Académica revisará los requisitos y procederá con la validación del
                            documento oficial, la designación del docente asesor y la asignación de la terna de jurados.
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
<script src="../js/api.js?v=<?php echo time(); ?>"></script>
<script src="../js/auth.js?v=<?php echo time(); ?>"></script>
<script src="estudiante.js?v=<?php echo time(); ?>"></script>
