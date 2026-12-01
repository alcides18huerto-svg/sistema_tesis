<?php
header('Location: etapa1-proyecto.php');
exit;

$page_title  = "Solicitar Trámite";
$module_name = "Mesa de Partes Virtual";

include '../includes/header.php';
include '../includes/sidebar.php';

$meses = [
    1 => 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre',
];
$lugar_fecha = 'Huánuco, ' . date('j') . ' de ' . $meses[(int) date('n')] . ' de ' . date('Y');
?>

<style>
    /* ── Réplica del Formulario Único de Trámite (FUT) de la UNHEVAL ───── */
    .fut-sheet {
        background: #fff;
        border: 1px solid #cbd5e1;
        border-radius: .75rem;
        overflow: hidden;
        box-shadow: 0 1px 2px rgba(15, 23, 42, .06);
    }

    .fut-head {
        border-bottom: 2px solid #14532d;
        background: #f8fafc;
    }

    .fut-head-inner {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 1rem;
        padding: 1rem 1.25rem;
    }

    .fut-logo {
        width: 56px;
        height: 56px;
        object-fit: contain;
    }

    .fut-univ {
        font-size: .8rem;
        font-weight: 700;
        letter-spacing: .08em;
        color: #14532d;
        line-height: 1.3;
        text-transform: uppercase;
    }

    .fut-univ small {
        display: block;
        margin-top: .15rem;
        font-size: .62rem;
        font-weight: 500;
        letter-spacing: .18em;
        color: #475569;
    }

    .fut-doc {
        text-align: right;
    }

    .fut-doc strong {
        display: block;
        font-size: .78rem;
        letter-spacing: .04em;
        color: #0f172a;
        text-transform: uppercase;
    }

    .fut-doc span {
        font-size: .68rem;
        color: #475569;
        letter-spacing: .12em;
    }

    .fut-row {
        display: grid;
        grid-template-columns: 3.25rem minmax(0, 1fr);
        border-top: 1px solid #cbd5e1;
    }

    .fut-row:first-child {
        border-top: 0;
    }

    .fut-num {
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: .85rem .25rem;
        font-size: .8rem;
        font-weight: 700;
        color: #14532d;
        background: #f8fafc;
        border-right: 1px solid #cbd5e1;
    }

    .fut-cell {
        padding: .75rem .9rem 1rem;
        min-width: 0;
    }

    .fut-label {
        display: block;
        margin-bottom: .35rem;
        font-size: .68rem;
        font-weight: 700;
        letter-spacing: .06em;
        text-transform: uppercase;
        color: #334155;
    }

    .fut-label .req {
        color: #b91c1c;
    }

    .fut-control {
        width: 100%;
        border: 1px solid #cbd5e1;
        border-radius: .45rem;
        background: #fff;
        padding: .5rem .65rem;
        font-size: .875rem;
        color: #0f172a;
        transition: border-color .15s ease, box-shadow .15s ease;
    }

    .fut-control::placeholder {
        color: #94a3b8;
    }

    .fut-control:focus {
        outline: none;
        border-color: #15803d;
        box-shadow: 0 0 0 3px rgba(21, 128, 61, .15);
    }

    .fut-control[readonly] {
        background: #f8fafc;
        color: #475569;
    }

    .fut-hint {
        margin-top: .3rem;
        font-size: .68rem;
        color: #64748b;
    }

    .fut-control.fut-code {
        display: inline-block;
        width: auto;
        max-width: 10rem;
        margin-top: .25rem;
        padding: .3rem .5rem;
        background: #f8fafc;
        color: #475569;
    }

    .fut-pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-top: 1px solid #cbd5e1;
    }

    .fut-pair > .fut-row {
        border-top: 0;
    }

    .fut-pair > .fut-row + .fut-row {
        border-left: 1px solid #cbd5e1;
    }

    .fut-options {
        display: flex;
        flex-wrap: wrap;
        gap: .55rem 1.25rem;
        align-items: center;
    }

    .fut-option {
        display: inline-flex;
        align-items: center;
        gap: .4rem;
        font-size: .82rem;
        color: #1e293b;
        cursor: pointer;
        user-select: none;
    }

    .fut-option input {
        accent-color: #15803d;
    }

    .fut-project {
        margin-top: 1rem;
        padding: .85rem;
        border: 1px dashed #86efac;
        border-radius: .6rem;
        background: #f0fdf4;
    }

    .fut-project-title {
        display: flex;
        align-items: center;
        gap: .45rem;
        margin-bottom: .7rem;
        font-size: .72rem;
        font-weight: 700;
        letter-spacing: .05em;
        text-transform: uppercase;
        color: #14532d;
    }

    .fut-signature-line {
        margin-top: .35rem;
        padding-top: .45rem;
        border-top: 1px solid #94a3b8;
        font-size: .68rem;
        color: #64748b;
        text-align: center;
    }

    .fut-declaration {
        display: flex;
        align-items: flex-start;
        gap: .5rem;
        margin-top: .6rem;
        font-size: .72rem;
        line-height: 1.4;
        color: #475569;
    }

    .fut-declaration input {
        margin-top: .15rem;
        accent-color: #15803d;
        flex-shrink: 0;
    }

    .fut-actions {
        padding: 1rem 1.25rem;
        border-top: 1px solid #e2e8f0;
        background: #f8fafc;
    }

    @media (max-width: 640px) {
        .fut-head-inner {
            grid-template-columns: auto 1fr;
        }

        .fut-doc {
            grid-column: 1 / -1;
            text-align: left;
        }

        .fut-pair {
            grid-template-columns: 1fr;
        }

        .fut-pair > .fut-row + .fut-row {
            border-left: 0;
            border-top: 1px solid #cbd5e1;
        }
    }
</style>

<div class="tesista-shell lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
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
                        <p class="text-xs text-slate-500 mt-1">
                            Complete el Formulario Único de Trámite (FUT) y adjunte los requisitos.
                        </p>
                    </div>
                </div>
            </div>

            <!-- Formulario FUT -->
            <section class="fut-sheet">
                <form id="requestForm">

                    <div class="fut-head">
                        <div class="fut-head-inner">
                            <img src="../assets/fonts/logo.png" alt="Escudo UNHEVAL" class="fut-logo">
                            <div class="fut-univ">
                                Universidad Nacional<br>Hermilio Valdizán
                                <small>Huánuco · Perú</small>
                            </div>
                            <div class="fut-doc">
                                <strong>Formulario Único de Trámite Virtual</strong>
                                <span>FUT</span>
                            </div>
                        </div>
                    </div>

                    <!-- 1. SOLICITO -->
                    <div class="fut-row">
                        <div class="fut-num">1.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqSolicito">Solicito <span class="req">*</span></label>
                            <input type="text" id="reqSolicito" class="fut-control" required
                                   value="Inscripción y aprobación del proyecto de tesis"
                                   placeholder="Trámite que solicita">
                        </div>
                    </div>

                    <!-- 2. AUTORIDAD A QUIEN SE DIRIGE -->
                    <div class="fut-row">
                        <div class="fut-num">2.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqAuthority">Autoridad a quien se dirige <span class="req">*</span></label>
                            <select id="reqAuthority" class="fut-control" required>
                                <option value="Dirección de la Escuela de Posgrado – Facultad de Psicología" selected>
                                    Dirección de la Escuela de Posgrado – Facultad de Psicología
                                </option>
                                <option value="Decanato de la Facultad de Psicología">
                                    Decanato de la Facultad de Psicología
                                </option>
                                <option value="Vicerrectorado de Investigación">
                                    Vicerrectorado de Investigación
                                </option>
                                <option value="Rectorado">Rectorado</option>
                            </select>
                        </div>
                    </div>

                    <!-- 3. DATOS DEL USUARIO -->
                    <div class="fut-row">
                        <div class="fut-num">3.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqFullName">Datos del usuario (nombres y apellidos) <span class="req">*</span></label>
                            <input type="text" id="reqFullName" class="fut-control" required
                                   placeholder="Nombres y apellidos completos" autocomplete="name">
                            <p class="fut-hint">
                                Código universitario:
                                <input type="text" id="studentCodeInput" class="fut-control fut-code"
                                       readonly aria-label="Código universitario">
                            </p>
                        </div>
                    </div>

                    <!-- 4. TIPO DE USUARIO -->
                    <div class="fut-row">
                        <div class="fut-num">4.</div>
                        <div class="fut-cell">
                            <span class="fut-label">Docente, administrativo, alumno, ex alumno, otros (especificar) <span class="req">*</span></span>
                            <div class="fut-options">
                                <label class="fut-option"><input type="radio" name="reqApplicantType" value="DOCENTE"> Docente</label>
                                <label class="fut-option"><input type="radio" name="reqApplicantType" value="ADMINISTRATIVO"> Administrativo</label>
                                <label class="fut-option"><input type="radio" name="reqApplicantType" value="ALUMNO" checked> Alumno</label>
                                <label class="fut-option"><input type="radio" name="reqApplicantType" value="EX_ALUMNO"> Ex alumno</label>
                                <label class="fut-option"><input type="radio" name="reqApplicantType" value="OTROS"> Otros (especificar)</label>
                            </div>
                            <input type="text" id="reqApplicantTypeOther" class="fut-control hidden mt-2"
                                   placeholder="Especifique el tipo de usuario" maxlength="80">
                        </div>
                    </div>

                    <!-- 5. DNI / 6. TELÉFONO -->
                    <div class="fut-pair">
                        <div class="fut-row">
                            <div class="fut-num">5.</div>
                            <div class="fut-cell">
                                <label class="fut-label" for="reqDni">DNI <span class="req">*</span></label>
                                <input type="text" id="reqDni" class="fut-control" required inputmode="numeric"
                                       pattern="[0-9]{8}" maxlength="8" placeholder="8 dígitos">
                            </div>
                        </div>
                        <div class="fut-row">
                            <div class="fut-num">6.</div>
                            <div class="fut-cell">
                                <label class="fut-label" for="reqPhone">Teléfono / celular <span class="req">*</span></label>
                                <input type="tel" id="reqPhone" class="fut-control" required
                                       maxlength="20" placeholder="Ej. 987654321" autocomplete="tel">
                            </div>
                        </div>
                    </div>

                    <!-- 7. DOMICILIO -->
                    <div class="fut-row">
                        <div class="fut-num">7.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqAddress">Domicilio del usuario (jr, av, calle, psje, urb, dist) <span class="req">*</span></label>
                            <input type="text" id="reqAddress" class="fut-control" required
                                   placeholder="Dirección completa" autocomplete="street-address">
                        </div>
                    </div>

                    <!-- 8. CORREO ELECTRÓNICO -->
                    <div class="fut-row">
                        <div class="fut-num">8.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqEmail">Correo electrónico (email) <span class="req">*</span></label>
                            <input type="email" id="reqEmail" class="fut-control" required readonly
                                   placeholder="correo@unheval.edu.pe" autocomplete="email">
                        </div>
                    </div>

                    <!-- 9. FUNDAMENTO DEL PEDIDO -->
                    <div class="fut-row">
                        <div class="fut-num">9.</div>
                        <div class="fut-cell">
                            <label class="fut-label" for="reqNotes">Fundamento del pedido <span class="req">*</span></label>
                            <textarea id="reqNotes" class="fut-control" rows="3" required
                                      placeholder="Exponga brevemente el motivo de su solicitud…"></textarea>

                            <div class="fut-project">
                                <p class="fut-project-title">
                                    <i data-lucide="graduation-cap" class="w-4 h-4"></i>
                                    Datos del proyecto de tesis
                                </p>

                                <div class="field">
                                    <label for="reqTitle" class="fut-label">Título propuesto de la tesis <span class="req">*</span></label>
                                    <input type="text" id="reqTitle" class="fut-control" required
                                           placeholder="Ingrese el título del proyecto o informe de tesis">
                                </div>

                                <div class="mt-3">
                                    <span class="fut-label">Modalidad de presentación <span class="req">*</span></span>
                                    <div class="fut-options">
                                        <label class="fut-option">
                                            <input type="radio" name="reqModality" value="INDIVIDUAL" checked>
                                            Individual (un solo tesista)
                                        </label>
                                        <label class="fut-option">
                                            <input type="radio" name="reqModality" value="GRUPAL">
                                            Grupal (dos tesistas)
                                        </label>
                                    </div>
                                </div>

                                <!-- Segundo tesista (solo modalidad grupal) -->
                                <div id="coauthorFields" class="hidden mt-3 rounded-lg border border-[#bbf7d0] bg-white/70 p-3 space-y-2">
                                    <p class="text-xs font-semibold text-slate-900 flex items-center gap-2">
                                        <i data-lucide="user-plus" class="w-4 h-4 text-[#14532d]"></i>
                                        Datos del segundo tesista
                                    </p>
                                    <div class="form-grid">
                                        <div class="field">
                                            <label for="coauthorCodeInput" class="fut-label">Código universitario del segundo tesista <span class="req">*</span></label>
                                            <input type="text" id="coauthorCodeInput" class="fut-control"
                                                   placeholder="Código registrado en el sistema" autocomplete="off">
                                        </div>
                                        <div class="field">
                                            <label for="coauthorNameInput" class="fut-label">Nombre del segundo tesista</label>
                                            <input type="text" id="coauthorNameInput" class="fut-control bg-slate-100 text-slate-500"
                                                   readonly placeholder="Se completa automáticamente">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- 10. DOCUMENTOS QUE SE ADJUNTAN -->
                    <div class="fut-row">
                        <div class="fut-num">10.</div>
                        <div class="fut-cell">
                            <span class="fut-label">Documentos que se adjuntan <span class="req">*</span></span>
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
                    </div>

                    <!-- 11. LUGAR Y FECHA / 12. FIRMA -->
                    <div class="fut-pair">
                        <div class="fut-row">
                            <div class="fut-num">11.</div>
                            <div class="fut-cell">
                                <label class="fut-label" for="reqPlaceDate">Lugar y fecha <span class="req">*</span></label>
                                <input type="text" id="reqPlaceDate" class="fut-control" required
                                       value="<?php echo htmlspecialchars($lugar_fecha, ENT_QUOTES, 'UTF-8'); ?>">
                            </div>
                        </div>
                        <div class="fut-row">
                            <div class="fut-num">12.</div>
                            <div class="fut-cell">
                                <label class="fut-label" for="reqSignatureName">Firma del usuario <span class="req">*</span></label>
                                <input type="text" id="reqSignatureName" class="fut-control" required
                                       placeholder="Escriba su nombre y apellidos" autocomplete="off">
                                <p class="fut-signature-line">Firma digital del solicitante</p>
                                <label class="fut-declaration">
                                    <input type="checkbox" id="reqDeclaration" required>
                                    <span>Declaro bajo juramento que la información consignada es veraz y que los
                                        documentos adjuntos son auténticos.</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- Acción -->
                    <div class="fut-actions">
                        <button type="submit" id="submitRequestBtn" class="btn btn-primary btn-block">
                            <i data-lucide="send" class="w-4 h-4"></i>
                            <span>Enviar solicitud a Secretaría</span>
                        </button>
                    </div>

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
