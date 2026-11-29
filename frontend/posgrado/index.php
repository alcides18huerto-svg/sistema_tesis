<?php
$page_title  = "Gestión de Tesis - Posgrado Psicología";
$module_name = "Facultad de Psicología - Posgrado";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado Institucional -->
            <div class="page-hero">
                <div class="flex items-start gap-3 min-w-0">
                    <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-[#14532d] to-[#166534] text-white flex items-center justify-center font-bold text-xl shadow-md shrink-0">
                        <i data-lucide="graduation-cap" class="w-6 h-6"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="eyebrow !text-[#14532d] !font-bold">UNIDAD DE POSGRADO · FACULTAD DE PSICOLOGÍA</span>
                            <span class="badge badge-success text-[11px]">Sistema Oficial UNHEVAL</span>
                        </div>
                        <h1 class="page-title text-slate-900 font-extrabold tracking-tight">Gestión del Procedimiento de Tesis</h1>
                    </div>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="loadAllData()" class="btn btn-outline btn-sm" title="Recargar datos">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Actualizar</span>
                    </button>
                    <button type="button" onclick="exportMarkdownReport()" class="btn btn-primary btn-sm bg-[#166534] hover:bg-[#166534] text-white shadow-sm">
                        <i data-lucide="file-down" class="w-4 h-4"></i>
                        <span>Descargar Reporte .md</span>
                    </button>
                </div>
            </div>

            <!-- Barra de Pestañas Jerárquicas (6 Pestañas según Manual) -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-1.5 overflow-x-auto">
                <div class="flex items-center gap-1 min-w-[760px]" id="posgradoTabs" role="tablist">
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-registro" aria-controls="tab-registro" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-[#bbf7d0] text-[#166534] text-[10px] flex items-center justify-center font-bold">1</span>
                        <span>Mesa de Partes y Registro</span>
                    </button>
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-asignacion" aria-controls="tab-asignacion" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] flex items-center justify-center font-bold">2</span>
                        <span>Asignación y Resoluciones</span>
                    </button>
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-revision" aria-controls="tab-revision" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-amber-100 text-amber-700 text-[10px] flex items-center justify-center font-bold">3</span>
                        <span>Revisión y Dictamen</span>
                    </button>
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-seguimiento" aria-controls="tab-seguimiento" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] flex items-center justify-center font-bold">4</span>
                        <span>Seguimiento y Plagio</span>
                    </button>
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-sustentaciones" aria-controls="tab-sustentaciones" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-[10px] flex items-center justify-center font-bold">5</span>
                        <span>Sustentaciones y Actas</span>
                    </button>
                    <button type="button" class="tab-btn flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50" data-tab="tab-reportes" aria-controls="tab-reportes" tabindex="-1" role="tab">
                        <span class="w-5 h-5 rounded-full bg-rose-100 text-rose-700 text-[10px] flex items-center justify-center font-bold">6</span>
                        <span>Reportes e Informes</span>
                    </button>
                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 1: MESA DE PARTES Y REGISTRO DE SOLICITUDES -->
            <!-- ========================================================================= -->
            <div id="tab-registro" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnRegistro">
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    
                    <!-- Formulario de Registro con CUT Automático -->
                    <section class="card card-pad lg:col-span-1 border border-slate-200">
                        <div class="flex items-center gap-2 pb-3 border-b border-slate-100 mb-4">
                            <i data-lucide="file-plus" class="w-5 h-5 text-[#14532d]"></i>
                            <div>
                                <h3 class="text-sm font-bold text-slate-900">Ingreso de Nuevo Expediente</h3>
                                <p class="text-xs text-slate-500">Mesa de Partes Virtual Posgrado</p>
                            </div>
                        </div>

                        <form id="newExpedienteForm" onsubmit="handleCreateExpediente(event)" class="space-y-4">
                            <div class="field">
                                <label class="label text-xs">Línea Académica de Posgrado (SGC) *</label>
                                <select id="expAcademicLine" class="select text-xs" onchange="onAcademicLineChange()">
                                    <option value="M2.1">Línea M2.1: Maestrías y Doctorados (FP M2.1.5)</option>
                                    <option value="M2.2">Línea M2.2: Segunda Especialidad Profesional (FP M2.2.5)</option>
                                </select>
                            </div>

                            <div class="field">
                                <label class="label text-xs" id="lblExpTitle">Título del Proyecto de Tesis *</label>
                                <textarea id="expTitle" class="input text-xs" rows="3" required placeholder="Ej: Efectos del programa de mindfulness en la autorregulación emocional..."></textarea>
                            </div>

                            <div class="field">
                                <label class="label text-xs" id="lblStudentCode">Código de Estudiante / Maestrando *</label>
                                <input type="text" id="expStudentCode" class="input text-xs" required placeholder="Ej: EST2026">
                            </div>

                            <div class="field">
                                <label class="label text-xs">Programa de Posgrado *</label>
                                <select id="expProgramType" class="select text-xs">
                                    <option value="Maestría en Psicología">Maestría en Psicología</option>
                                    <option value="Doctorado en Psicología">Doctorado en Psicología</option>
                                    <option value="Maestría en Educación">Maestría en Educación</option>
                                    <option value="Doctorado en Educación">Doctorado en Educación</option>
                                </select>
                            </div>

                            <div class="field">
                                <label class="label text-xs">Línea de Investigación en Psicología *</label>
                                <select id="expResearchLine" class="select text-xs">
                                    <option value="Psicología Clínica y de la Salud">Psicología Clínica y de la Salud</option>
                                    <option value="Psicología Educativa y Desarrollo Humano">Psicología Educativa y Desarrollo Humano</option>
                                    <option value="Psicología Social, Comunitaria y Organizacional">Psicología Social, Comunitaria y Organizacional</option>
                                    <option value="Neurociencias y Psicología Cognitiva">Neurociencias y Psicología Cognitiva</option>
                                </select>
                            </div>

                            <div class="p-3 bg-[#f0fdf4]/70 border border-[#bbf7d0] rounded-lg text-xs space-y-1">
                                <div class="font-bold text-[#14532d] flex items-center gap-1.5">
                                    <i data-lucide="shield-check" class="w-4 h-4 text-[#14532d]"></i>
                                    Generación de CUT Automático
                                </div>
                                <p class="text-[#166534] text-[11px]">
                                    El sistema emitirá el <strong>Código Único de Trámite (CUT)</strong> oficial y derivará a la Unidad de Posgrado.
                                </p>
                            </div>

                            <button type="submit" id="btnSubmitExpediente" class="btn btn-primary btn-block text-xs py-2.5">
                                <i data-lucide="send" class="w-4 h-4"></i>
                                <span>Registrar Expediente y Generar CUT</span>
                            </button>
                        </form>
                    </section>

                    <!-- Listado y Dashboard de Expedientes -->
                    <section class="card card-flush lg:col-span-2 border border-slate-200">
                        <div class="card-header p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="folder" class="w-4 h-4 text-slate-500"></i>
                                    Expedientes Activos en Mesa de Partes
                                    <span class="badge badge-neutral text-xs" id="expTotalBadge">0</span>
                                </h3>
                                <p class="text-xs text-slate-500">Trazabilidad por CUT y estado normativo</p>
                            </div>

                            <div class="flex items-center gap-2">
                                <input type="text" id="searchExpTable" oninput="filterExpTable()" placeholder="Buscar CUT, tesista o título..." class="input input-sm text-xs w-52">
                                <select id="filterStageTable" onchange="filterExpTable()" class="select select-sm text-xs w-36">
                                    <option value="">Todas las etapas</option>
                                    <option value="1">Etapa 1: Registro</option>
                                    <option value="2">Etapa 2: Resolución</option>
                                    <option value="3">Etapa 3: Dictamen</option>
                                    <option value="4">Etapa 4: Ética/Plagio</option>
                                    <option value="5">Etapa 5: Sustentación</option>
                                    <option value="6">Etapa 6: Grado</option>
                                </select>
                            </div>
                        </div>

                        <div class="table-wrap">
                            <table class="table text-xs">
                                <thead>
                                    <tr>
                                        <th>CUT / Expediente</th>
                                        <th>Tesista</th>
                                        <th>Título y Línea</th>
                                        <th>Etapa Flujo</th>
                                        <th>Estado</th>
                                        <th class="text-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody id="expedientesTableBody">
                                    <tr>
                                        <td colspan="6" class="text-center py-8 text-slate-400">
                                            <span class="spinner"></span> Cargando expedientes...
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 2: ASIGNACIÓN DE ASESORES, JURADOS Y RESOLUCIONES -->
            <!-- ========================================================================= -->
            <div id="tab-asignacion" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnAsignacion" hidden>
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    
                    <!-- Matriz de Carga y Líneas de Investigación Docente -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3">
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="scale" class="w-4 h-4 text-indigo-600"></i>
                                Matriz de Docentes y Carga Tutorial
                            </h3>
                            <p class="text-xs text-slate-500">Control de líneas de Psicología y cupos máximos</p>
                        </div>

                        <div class="space-y-3 max-h-[460px] overflow-y-auto pr-1" id="teachersMatrixList">
                            <p class="text-xs text-slate-400 text-center py-6">Cargando catálogo docente...</p>
                        </div>
                    </section>

                    <!-- Generador y Visor de Resolución Decanal Oficial -->
                    <section class="card card-pad border border-slate-200 lg:col-span-2 space-y-5">
                        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="scroll-text" class="w-4 h-4 text-[#14532d]"></i>
                                    Generador de Resolución Decanal
                                </h3>
                                <p class="text-xs text-slate-500">Designación formal del Asesor y terna de Jurados Calificadores</p>
                            </div>
                            <div class="flex items-center gap-2">
                                <button type="button" onclick="printResolutionPreview()" class="btn btn-outline btn-sm text-xs">
                                    <i data-lucide="printer" class="w-4 h-4"></i>
                                    <span>Imprimir / PDF</span>
                                </button>
                            </div>
                        </div>

                        <!-- Selector de expediente para generar resolución -->
                        <div class="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                            <label class="font-bold text-slate-700 whitespace-nowrap">Seleccionar Tesis:</label>
                            <select id="resThesisSelect" onchange="loadResolutionPreview()" class="select select-sm text-xs flex-1">
                                <option value="">Seleccione un expediente registrado...</option>
                            </select>
                        </div>

                        <!-- Formato Oficial de Resolución Decanal -->
                        <div id="resolutionDocPaper" class="bg-white border border-slate-300 rounded-xl p-6 sm:p-8 shadow-sm space-y-4 font-serif text-slate-900 text-xs sm:text-sm">
                            <div class="text-center border-b-2 border-slate-900 pb-3 space-y-0.5">
                                <p class="font-bold tracking-widest text-[11px] uppercase">UNIVERSIDAD NACIONAL HERMILIO VALDIZÁN DE HUÁNUCO</p>
                                <p class="font-extrabold text-sm sm:text-base tracking-wide uppercase text-[#14532d]">FACULTAD DE PSICOLOGÍA</p>
                                <p class="text-[11px] uppercase tracking-wider text-slate-700">UNIDAD DE POSGRADO</p>
                            </div>

                            <div class="text-center pt-2">
                                <h4 class="font-extrabold text-sm uppercase underline decoration-2 decoration-blue-800" id="resPaperNumber">
                                    RESOLUCIÓN DECANAL N° 000-2026-D-FPSI-UNHEVAL
                                </h4>
                                <p class="text-slate-600 text-[11px] mt-1" id="resPaperDate">Huánuco, 02 de Noviembre de 2026</p>
                            </div>

                            <div class="space-y-2 text-justify text-[11.5px] leading-relaxed">
                                <p><strong>VISTO:</strong> El expediente con Código Único de Trámite <span id="resPaperCut" class="font-mono font-bold text-[#166534]">[CUT-2026-XXXX]</span> presentado por el/la maestrando(a) <strong id="resPaperAuthor">[NOMBRE DEL TESISTA]</strong>, solicitando la designación de Asesor y Jurado Evaluador para el Proyecto de Tesis titulado: <em id="resPaperTitle">"[TÍTULO DEL PROYECTO DE INVESTIGACIÓN]"</em>.</p>
                                
                                <p><strong>CONSIDERANDO:</strong> Que, de conformidad con la Ley Universitaria N° 30220 y el Reglamento General de Grados y Títulos de Posgrado de la UNHEVAL, corresponde a la Unidad de Posgrado validar la pertinencia académica y al Decanato formalizar la designación de las comisiones evaluadoras;</p>

                                <p><strong>SE RESUELVE:</strong></p>
                                <p><strong>ARTÍCULO 1°.-</strong> DESIGNAR como <strong>DOCENTE ASESOR</strong> del mencionado proyecto de investigación a:</p>
                                <p class="pl-4 font-bold text-slate-900" id="resPaperAdvisor">— Docente Asesor Asignado</p>

                                <p><strong>ARTÍCULO 2°.-</strong> CONFORMAR el <strong>JURADO EVALUADOR Y CALIFICADOR</strong> del proyecto de tesis integrado por los siguientes docentes:</p>
                                <ul class="pl-6 list-disc space-y-1 font-semibold" id="resPaperJuryList">
                                    <li>Presidente: —</li>
                                    <li>Secretario: —</li>
                                    <li>Vocal: —</li>
                                </ul>

                                <p><strong>ARTÍCULO 3°.-</strong> NOTIFICAR a los interesados y a las instancias correspondientes para los fines pertinentes de ley.</p>
                            </div>

                            <div class="pt-8 flex justify-end">
                                <div class="text-center w-64 border-t border-slate-800 pt-2 text-[11px]">
                                    <p class="font-bold uppercase">DECANO</p>
                                    <p class="text-slate-600">Facultad de Psicología - UNHEVAL</p>
                                </div>
                            </div>
                        </div>
                    </section>

                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 3: REVISIÓN DE PROYECTOS Y DICTÁMENES DE JURADO -->
            <!-- ========================================================================= -->
            <div id="tab-revision" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnRevision" hidden>
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                    <!-- Visualizador de Expediente y Documento -->
                    <section class="card card-pad border border-slate-200 lg:col-span-2 space-y-4">
                        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="book-open" class="w-4 h-4 text-amber-600"></i>
                                    Bandeja de Revisión y Visualizador Integrado
                                </h3>
                                <p class="text-xs text-slate-500">Lectura crítica y contraste metodológico del proyecto</p>
                            </div>

                            <select id="revThesisSelect" onchange="loadRevisionDetails()" class="select select-sm text-xs w-64">
                                <option value="">Seleccionar expediente a evaluar...</option>
                            </select>
                        </div>

                        <div class="bg-slate-100 rounded-xl border border-slate-200 p-4 min-h-[360px] flex flex-col items-center justify-center text-center space-y-3" id="docViewerBox">
                            <i data-lucide="file-text" class="w-12 h-12 text-slate-400"></i>
                            <div>
                                <p class="text-sm font-bold text-slate-700" id="revDocName">Seleccione un expediente de la lista superior</p>
                                <p class="text-xs text-slate-500" id="revDocMeta">Visualización segura de documentos en PDF / DOCX</p>
                            </div>
                            <div class="flex gap-2">
                                <a href="#" id="revDocDownloadLink" target="_blank" class="btn btn-outline btn-sm text-xs hidden">
                                    <i data-lucide="download" class="w-4 h-4"></i>
                                    <span>Descargar Documento</span>
                                </a>
                            </div>
                        </div>

                        <!-- Historial de Versiones -->
                        <div class="border-t border-slate-100 pt-3">
                            <p class="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                                <i data-lucide="history" class="w-3.5 h-3.5 text-slate-500"></i>
                                Historial de Archivos y Versiones Subidas
                            </p>
                            <div id="revDocVersionsList" class="text-xs text-slate-500 space-y-1">
                                <p class="text-slate-400">No hay versiones seleccionadas.</p>
                            </div>
                        </div>
                    </section>

                    <!-- Matriz de Correcciones y Formulario de Dictamen -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3">
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="list-checks" class="w-4 h-4 text-[#14532d]"></i>
                                Matriz de Observaciones
                            </h3>
                            <p class="text-xs text-slate-500">Registro con Línea, Página y Corrección</p>
                        </div>

                        <form id="addObservationForm" onsubmit="handleAddObservation(event)" class="space-y-3">
                            <div class="grid grid-cols-2 gap-2">
                                <div class="field">
                                    <label class="label text-[11px]">Página</label>
                                    <input type="number" id="obsPageInput" min="1" class="input input-sm text-xs" placeholder="Pág.">
                                </div>
                                <div class="field">
                                    <label class="label text-[11px]">Línea</label>
                                    <input type="number" id="obsLineInput" min="1" class="input input-sm text-xs" placeholder="Lín.">
                                </div>
                            </div>

                            <div class="field">
                                <label class="label text-[11px]">Observación Metodológica / Técnica *</label>
                                <textarea id="obsDescInput" rows="2" class="input text-xs" required placeholder="Detalle la observación o corrección requerida..."></textarea>
                            </div>

                            <button type="submit" class="btn btn-outline btn-block text-xs py-2">
                                <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i>
                                <span>Agregar Observación a la Matriz</span>
                            </button>
                        </form>

                        <!-- Lista de observaciones activas -->
                        <div class="space-y-2 max-h-56 overflow-y-auto pr-1 border-t border-slate-100 pt-3" id="observationsTableList">
                            <p class="text-xs text-slate-400 text-center py-4">Sin observaciones registradas.</p>
                        </div>

                        <!-- Emisión de Dictamen / Informe de Aptitud -->
                        <div class="border-t border-slate-200 pt-4 space-y-3">
                            <p class="text-xs font-bold text-slate-800">Emisión de Dictamen del Proyecto:</p>
                            <div class="grid grid-cols-3 gap-1.5">
                                <button type="button" onclick="submitVerdict('APROBADO')" class="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                                    ✓ Aprobar
                                </button>
                                <button type="button" onclick="submitVerdict('OBSERVADO')" class="btn btn-sm bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold">
                                    ⚠ Observar
                                </button>
                                <button type="button" onclick="submitVerdict('RECHAZADO')" class="btn btn-sm bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">
                                    ✗ Rechazar
                                </button>
                            </div>
                            <button type="button" onclick="generateAptitudeReport()" class="btn btn-outline btn-block text-xs py-2">
                                <i data-lucide="file-check" class="w-3.5 h-3.5 text-emerald-600"></i>
                                <span>Generar Informe de Aptitud</span>
                            </button>
                        </div>
                    </section>

                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 4: SEGUIMIENTO, CONTROL DE ÉTICA Y ANTIPLAGIO -->
            <!-- ========================================================================= -->
            <div id="tab-seguimiento" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnSeguimiento" hidden>
                <!-- Selector superior -->
                <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-4 flex-wrap">
                    <div class="flex items-center gap-3">
                        <i data-lucide="search" class="w-5 h-5 text-emerald-600"></i>
                        <div>
                            <h3 class="text-sm font-bold text-slate-900">Expediente en Desarrollo</h3>
                            <p class="text-xs text-slate-500">Seguimiento de bitácora, Turnitin y consideraciones éticas</p>
                        </div>
                    </div>
                    <select id="segThesisSelect" onchange="loadSeguimientoData()" class="select select-sm text-xs w-72">
                        <option value="">Seleccionar expediente...</option>
                    </select>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    
                    <!-- Control Antiplagio Turnitin -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="fingerprint" class="w-4 h-4 text-emerald-600"></i>
                                    Control Antiplagio (Turnitin)
                                </h3>
                                <p class="text-xs text-slate-500">Reglamento: máximo permitido ≤ 20%</p>
                            </div>
                            <span id="turnitinStatusBadge" class="badge badge-neutral text-xs">Pendiente</span>
                        </div>

                        <div class="p-4 bg-slate-50 rounded-xl text-center space-y-2 border border-slate-200">
                            <span class="text-xs font-bold text-slate-500 uppercase">Similitud Textual</span>
                            <div class="text-4xl font-extrabold" id="turnitinPercentDisplay">0%</div>
                            <p class="text-[11px] text-slate-500" id="turnitinMessage">Sin reporte cargado</p>
                        </div>

                        <form id="turnitinForm" onsubmit="handleSaveTurnitin(event)" class="space-y-3">
                            <div class="field">
                                <label class="label text-xs">Ingresar Porcentaje de Similitud (%) *</label>
                                <input type="number" step="0.1" min="0" max="100" id="turnitinPercentInput" class="input text-xs" required placeholder="Ej: 14.5">
                            </div>

                            <button type="submit" class="btn btn-primary btn-block text-xs py-2.5">
                                <i data-lucide="upload-cloud" class="w-4 h-4"></i>
                                <span>Actualizar Informe Turnitin</span>
                            </button>
                        </form>
                    </section>

                    <!-- Check-list de Validación Ética en Psicología -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="heart-handshake" class="w-4 h-4 text-rose-600"></i>
                                    Validación Ética Psicológica
                                </h3>
                                <p class="text-xs text-slate-500">Comité de Ética e Integridad Científica</p>
                            </div>
                            <span id="ethicsStatusBadge" class="badge badge-neutral text-xs">Sin validar</span>
                        </div>

                        <div class="space-y-3 text-xs">
                            <label class="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                <input type="checkbox" id="checkConsent" class="mt-0.5 rounded text-[#14532d]">
                                <div>
                                    <span class="font-bold text-slate-800">Consentimiento / Asentimiento Informado</span>
                                    <p class="text-[11px] text-slate-500">Firmado por los participantes o tutores legales de la muestra.</p>
                                </div>
                            </label>

                            <label class="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                <input type="checkbox" id="checkPrivacy" class="mt-0.5 rounded text-[#14532d]">
                                <div>
                                    <span class="font-bold text-slate-800">Protección y Anonimización de Datos</span>
                                    <p class="text-[11px] text-slate-500">Confidencialidad estricta de expedientes o historias clínicas.</p>
                                </div>
                            </label>

                            <label class="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                <input type="checkbox" id="checkCommittee" class="mt-0.5 rounded text-[#14532d]">
                                <div>
                                    <span class="font-bold text-slate-800">Dictamen Favorable del Comité de Ética</span>
                                    <p class="text-[11px] text-slate-500">Constancia institucional emitida por Posgrado Psicología.</p>
                                </div>
                            </label>
                        </div>

                        <button type="button" onclick="handleSaveEthics()" class="btn btn-outline btn-block text-xs py-2.5">
                            <i data-lucide="check-circle" class="w-4 h-4 text-emerald-600"></i>
                            <span>Guardar Dictamen Ético</span>
                        </button>
                    </section>

                    <!-- Bitácora Digital de Reuniones Asesor-Tesista -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3">
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="calendar" class="w-4 h-4 text-[#14532d]"></i>
                                Bitácora de Asesorías
                            </h3>
                            <p class="text-xs text-slate-500">Acuerdos y firmas electrónicas de avance</p>
                        </div>

                        <form id="newMeetingForm" onsubmit="handleCreateMeeting(event)" class="space-y-2">
                            <div class="field">
                                <label class="label text-[11px]">Fecha y Hora de la Sesión</label>
                                <input type="datetime-local" id="meetingDateInput" class="input input-sm text-xs" required>
                            </div>

                            <div class="field">
                                <label class="label text-[11px]">Acuerdos y Compromisos *</label>
                                <textarea id="meetingAgreementInput" rows="2" class="input text-xs" required placeholder="Ej: Análisis estadístico con SPSS y discusión de resultados..."></textarea>
                            </div>

                            <button type="submit" class="btn btn-outline btn-block text-xs py-2">
                                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                                <span>Registrar Sesión de Bitácora</span>
                            </button>
                        </form>

                        <div class="space-y-2 max-h-52 overflow-y-auto pr-1 border-t border-slate-100 pt-3" id="meetingsHistoryList">
                            <p class="text-xs text-slate-400 text-center py-4">Sin sesiones registradas en la bitácora.</p>
                        </div>
                    </section>

                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 5: PROGRAMACIÓN DE SUSTENTACIONES Y GENERACIÓN DE ACTAS -->
            <!-- ========================================================================= -->
            <div id="tab-sustentaciones" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnSustentaciones" hidden>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    
                    <!-- Programación de Defensa Pública -->
                    <section class="card card-pad border border-slate-200 space-y-4">
                        <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="calendar-check-2" class="w-4 h-4 text-purple-600"></i>
                                    Programación de la Sustentación Pública
                                </h3>
                                <p class="text-xs text-slate-500">Reserva de auditorio o enlace virtual</p>
                            </div>
                        </div>

                        <form id="scheduleDefenseForm" onsubmit="handleScheduleDefense(event)" class="space-y-4">
                            <div class="field">
                                <label class="label text-xs">Seleccionar Expediente Aprobado *</label>
                                <select id="defThesisSelect" onchange="loadDefenseDetails()" class="select text-xs" required>
                                    <option value="">Seleccione tesis lista para sustentar...</option>
                                </select>
                            </div>

                            <div class="field">
                                <label class="label text-xs">Fecha y Hora Programada *</label>
                                <input type="datetime-local" id="defDateTime" class="input text-xs" required>
                            </div>

                            <div class="field">
                                <label class="label text-xs">Modalidad de Defensa *</label>
                                <select id="defModality" class="select text-xs">
                                    <option value="PRESENCIAL">Presencial (Auditorio Facultad de Psicología)</option>
                                    <option value="VIRTUAL_ZOOM">Virtual (Plataforma Zoom Institucional)</option>
                                    <option value="VIRTUAL_TEAMS">Virtual (Microsoft Teams)</option>
                                </select>
                            </div>

                            <div class="field">
                                <label class="label text-xs">Ubicación física o Enlace Web *</label>
                                <input type="text" id="defLocation" class="input text-xs" required placeholder="Ej: Auditorio de Posgrado 2° Piso o https://unheval.zoom.us/j/...">
                            </div>

                            <button type="submit" class="btn btn-primary btn-block text-xs py-2.5 bg-purple-700 hover:bg-purple-800 text-white">
                                <i data-lucide="bell" class="w-4 h-4"></i>
                                <span>Programar y Notificar a Tesista y Jurados</span>
                            </button>
                        </form>
                    </section>

                    <!-- Deliberación y Acta de Sustentación en Tiempo Real -->
                    <section class="card card-pad border border-slate-200 space-y-4">
                        <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="award" class="w-4 h-4 text-indigo-600"></i>
                                    Deliberación y Firma del Acta de Grado
                                </h3>
                                <p class="text-xs text-slate-500">Cierre de evaluación con calificación oficial</p>
                            </div>
                            <span id="actaStatusBadge" class="badge badge-neutral text-xs">Sin emitir</span>
                        </div>

                        <form id="defenseActForm" onsubmit="handleSignDefenseAct(event)" class="space-y-4">
                            <div class="field">
                                <label class="label text-xs">Calificación Final Obtenida (Escala vigesimal 0-20) *</label>
                                <input type="number" step="0.5" min="0" max="20" id="defScoreInput" class="input text-xs" required placeholder="Ej: 18.5">
                            </div>

                            <div class="field">
                                <label class="label text-xs">Veredicto Oficial del Jurado Calificador *</label>
                                <select id="defResultSelect" class="select text-xs" required>
                                    <option value="UNANIMIDAD">Aprobado por Unanimidad</option>
                                    <option value="MAYORIA">Aprobado por Mayoría</option>
                                    <option value="DESAPROBADO">Desaprobado</option>
                                </select>
                            </div>

                            <div class="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2 text-xs">
                                <div class="font-bold text-indigo-950 flex items-center gap-2">
                                    <i data-lucide="pen-tool" class="w-4 h-4 text-indigo-700"></i>
                                    Firma Digital en Tiempo Real
                                </div>
                                <p class="text-indigo-800 text-[11px]">
                                    Al confirmar, se generará el <strong>Acta de Sustentación</strong> numerada y se habilitará el pase a la <strong>Etapa 6: Emisión del Grado Académico y Depósito en Repositorio</strong> (SUNEDU/RENATI).
                                </p>
                            </div>

                            <button type="submit" class="btn btn-primary btn-block text-xs py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white">
                                <i data-lucide="check-check" class="w-4 h-4"></i>
                                <span>Firmar y Emitir Acta Oficial de Sustentación</span>
                            </button>
                        </form>
                    </section>

                </div>
            </div>

            <!-- ========================================================================= -->
            <!-- PESTAÑA 6: REPORTES, INDICADORES E INFORMES DE SISTEMA -->
            <!-- ========================================================================= -->
            <div id="tab-reportes" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnReportes" hidden>
                
                <!-- KPIs Principales -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="card card-pad border border-slate-200 space-y-1">
                        <span class="eyebrow text-slate-500">Expedientes Activos</span>
                        <div class="text-3xl font-extrabold text-[#166534]" id="kpiActiveCount">—</div>
                        <p class="text-[11px] text-slate-500">En proceso de posgrado</p>
                    </div>

                    <div class="card card-pad border border-slate-200 space-y-1">
                        <span class="eyebrow text-slate-500">Tesis Aprobadas</span>
                        <div class="text-3xl font-extrabold text-emerald-600" id="kpiApprovedCount">—</div>
                        <p class="text-[11px] text-slate-500">Este período académico</p>
                    </div>

                    <div class="card card-pad border border-slate-200 space-y-1">
                        <span class="eyebrow text-slate-500">En Fase de Revisión</span>
                        <div class="text-3xl font-extrabold text-amber-500" id="kpiInReviewCount">—</div>
                        <p class="text-[11px] text-slate-500">Evaluación por jurados</p>
                    </div>

                    <div class="card card-pad border border-slate-200 space-y-1">
                        <span class="eyebrow text-slate-500">Tiempo Promedio</span>
                        <div class="text-3xl font-extrabold text-purple-600" id="kpiAvgDays">—</div>
                        <p class="text-[11px] text-slate-500">Días de tramitación</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    
                    <!-- Desglose por las 6 Etapas de Proceso -->
                    <section class="card card-pad border border-slate-200 lg:col-span-2 space-y-4">
                        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <i data-lucide="bar-chart-3" class="w-4 h-4 text-[#14532d]"></i>
                                    Desglose por Etapas de Proceso
                                </h3>
                                <p class="text-xs text-slate-500">Control de plazos normativos por etapa institucional</p>
                            </div>
                            <div class="flex gap-2">
                                <button type="button" onclick="exportMarkdownReport()" class="btn btn-outline btn-sm text-xs">
                                    <i data-lucide="file-code" class="w-4 h-4 text-[#14532d]"></i>
                                    <span>Exportar .md</span>
                                </button>
                                <button type="button" onclick="exportCsvReport()" class="btn btn-outline btn-sm text-xs">
                                    <i data-lucide="sheet" class="w-4 h-4 text-emerald-600"></i>
                                    <span>Exportar CSV</span>
                                </button>
                            </div>
                        </div>

                        <div class="table-wrap">
                            <table class="table text-xs">
                                <thead>
                                    <tr>
                                        <th>Etapa Normativa</th>
                                        <th class="text-center">Total Tesis</th>
                                        <th class="text-center">En Tiempo Reglamentario</th>
                                        <th class="text-center">Fuera de Plazo</th>
                                    </tr>
                                </thead>
                                <tbody id="stagesTableBody">
                                    <tr><td colspan="4" class="text-center py-6 text-slate-400">Cargando métricas de etapas...</td></tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Alertas y Cuellos de Botella -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            <div class="p-3 rounded-lg border border-red-200 bg-red-50/60 flex items-center gap-3">
                                <div class="w-9 h-9 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                                    <i data-lucide="alert-triangle" class="w-5 h-5"></i>
                                </div>
                                <div class="min-w-0">
                                    <p class="text-xs font-bold text-red-900" id="alertJuriesCount">— Docentes</p>
                                    <p class="text-[11px] text-red-700">Jurados con retraso en dictamen (&gt; 15 días)</p>
                                </div>
                            </div>

                            <div class="p-3 rounded-lg border border-amber-200 bg-amber-50/60 flex items-center gap-3">
                                <div class="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                                    <i data-lucide="clock" class="w-5 h-5"></i>
                                </div>
                                <div class="min-w-0">
                                    <p class="text-xs font-bold text-amber-900" id="alertObsCount">— Estudiantes</p>
                                    <p class="text-[11px] text-amber-700">Proyectos con observaciones pendientes (&gt; 30 días)</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- Distribución por Líneas de Investigación en Psicología -->
                    <section class="card card-pad border border-slate-200 lg:col-span-1 space-y-4">
                        <div class="border-b border-slate-100 pb-3">
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="pie-chart" class="w-4 h-4 text-indigo-600"></i>
                                Líneas de Investigación
                            </h3>
                            <p class="text-xs text-slate-500">Distribución porcentual en la Facultad de Psicología</p>
                        </div>

                        <div class="space-y-4 text-xs" id="linesPercentContainer">
                            <div>
                                <div class="flex justify-between mb-1">
                                    <span class="font-bold text-slate-800">Psicología Clínica y de la Salud</span>
                                    <span class="font-bold text-[#166534]" id="pctClinica">0%</span>
                                </div>
                                <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div class="bg-[#15803d] h-2 rounded-full transition-all" id="barClinica" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between mb-1">
                                    <span class="font-bold text-slate-800">Psicología Educativa y Desarrollo</span>
                                    <span class="font-bold text-indigo-700" id="pctEducativa">0%</span>
                                </div>
                                <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div class="bg-indigo-600 h-2 rounded-full transition-all" id="barEducativa" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between mb-1">
                                    <span class="font-bold text-slate-800">Psicología Social y Organizacional</span>
                                    <span class="font-bold text-emerald-700" id="pctSocial">0%</span>
                                </div>
                                <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div class="bg-emerald-600 h-2 rounded-full transition-all" id="barSocial" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between mb-1">
                                    <span class="font-bold text-slate-800">Neurociencias y Psicología Cognitiva</span>
                                    <span class="font-bold text-purple-700" id="pctNeuro">0%</span>
                                </div>
                                <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div class="bg-purple-600 h-2 rounded-full transition-all" id="barNeuro" style="width: 0%"></div>
                                </div>
                            </div>
                        </div>

                        <!-- Botón directo de exportación Markdown conforme al manual -->
                        <div class="border-t border-slate-100 pt-3">
                            <button type="button" onclick="exportMarkdownReport()" class="btn btn-primary btn-block text-xs py-2.5 bg-slate-900 hover:bg-slate-800 text-white">
                                <i data-lucide="download" class="w-4 h-4"></i>
                                <span>Descargar Plantilla Oficial .md</span>
                            </button>
                        </div>
                    </section>

                </div>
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
<script src="posgrado.js?v=<?php echo @filemtime(__DIR__ . '/posgrado.js') ?: 1; ?>"></script>

