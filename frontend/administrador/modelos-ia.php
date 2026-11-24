<?php
$page_title  = "Modelos de IA y Estructuras de Tesis";
$module_name = "Administración de Inteligencia Artificial";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Hero de la página -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow flex items-center gap-1.5 text-indigo-600 font-bold">
                        <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Módulos de Aprendizaje Automático
                    </p>
                    <h1 class="page-title text-slate-900">Modelos de IA y Estructuras de Tesis</h1>
                    <p class="page-subtitle text-slate-500">
                        Entrene y calibre el modelo predictivo de aprobación (Random Forest) y gestione el corpus de estructuras normativas (NLP) para la revisión automática de tesis.
                    </p>
                </div>
                <div class="row gap-2 shrink-0">
                    <button type="button" id="refreshAllBtn" class="btn btn-outline btn-sm" onclick="loadAllAiData()">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Actualizar estado</span>
                    </button>
                    <a href="../ia/analisis-tesis.php" class="btn btn-outline btn-sm text-indigo-600 border-indigo-200 hover:bg-indigo-50">
                        <i data-lucide="file-search" class="w-4 h-4"></i>
                        <span>Visor NLP</span>
                    </a>
                </div>
            </div>

            <!-- Métricas y Estado del Modelo -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="card p-4 border border-slate-200 bg-white shadow-sm flex items-center gap-3.5">
                    <div class="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <i data-lucide="cpu" class="w-6 h-6"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Estado del Modelo</p>
                        <p class="text-base font-bold text-slate-900 truncate" id="kpiModelStatus">Cargando…</p>
                        <span class="inline-block mt-0.5 text-[11px] font-semibold text-slate-400" id="kpiModelSource">—</span>
                    </div>
                </div>

                <div class="card p-4 border border-slate-200 bg-white shadow-sm flex items-center gap-3.5">
                    <div class="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <i data-lucide="target" class="w-6 h-6"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Precisión (Accuracy)</p>
                        <p class="text-2xl font-black text-slate-900" id="kpiAccuracy">—</p>
                        <span class="inline-block mt-0.5 text-[11px] font-semibold text-slate-400" id="kpiAccuracyHint">Random Forest</span>
                    </div>
                </div>

                <div class="card p-4 border border-slate-200 bg-white shadow-sm flex items-center gap-3.5">
                    <div class="h-12 w-12 rounded-xl bg-[#f0fdf4] text-[#14532d] flex items-center justify-center shrink-0">
                        <i data-lucide="database" class="w-6 h-6"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Muestras Entrenadas</p>
                        <p class="text-2xl font-black text-slate-900" id="kpiSamples">—</p>
                        <span class="inline-block mt-0.5 text-[11px] font-semibold text-slate-400" id="kpiSamplesHint">casos evaluados</span>
                    </div>
                </div>

                <div class="card p-4 border border-slate-200 bg-white shadow-sm flex items-center gap-3.5">
                    <div class="h-12 w-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <i data-lucide="book-marked" class="w-6 h-6"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Corpus de Estructuras</p>
                        <p class="text-2xl font-black text-slate-900" id="kpiStructures">—</p>
                        <span class="inline-block mt-0.5 text-[11px] font-semibold text-slate-400" id="kpiCorpusHint">documentos indexados</span>
                    </div>
                </div>
            </div>

            <!-- Navegación por pestañas (centrada y adaptable) -->
            <div class="border-b border-slate-200">
                <nav class="tabs-nav" role="tablist" aria-label="Pestañas de IA" data-tabs="auto">
                    <button type="button" role="tab" aria-selected="true" aria-controls="structuresTab" id="tabBtnStructures"
                            class="tab-btn" data-tab="structuresTab">
                        <i data-lucide="file-up" class="w-4 h-4 shrink-0"></i>
                        <span>Subir Estructuras de Tesis</span>
                        <span class="badge badge-neutral text-[10px]" id="tabBadgeStructures">0</span>
                    </button>

                    <button type="button" role="tab" aria-selected="false" aria-controls="trainingTab" id="tabBtnTraining"
                            class="tab-btn" data-tab="trainingTab" tabindex="-1">
                        <i data-lucide="brain-circuit" class="w-4 h-4 shrink-0"></i>
                        <span>Entrenar por Modelos</span>
                    </button>

                    <button type="button" role="tab" aria-selected="false" aria-controls="simulatorTab" id="tabBtnSimulator"
                            class="tab-btn" data-tab="simulatorTab" tabindex="-1">
                        <i data-lucide="gauge" class="w-4 h-4 shrink-0"></i>
                        <span>Simulador Predictivo</span>
                    </button>
                </nav>
            </div>

            <!-- ============================================================== -->
            <!-- PESTAÑA 1: SUBIR ESTRUCTURAS DE TESIS (CORPUS NLP)             -->
            <!-- ============================================================== -->
            <div id="structuresTab" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnStructures">
                <!-- Tarjeta explicativa y subida -->
                <div class="card p-6 bg-white border border-slate-200 shadow-sm space-y-5">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                            <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="upload-cloud" class="w-5 h-5 text-indigo-600"></i>
                                Carga de Estructuras y Plantillas Normativas
                            </h2>
                            <p class="text-xs text-slate-500 mt-1">
                                Suba los reglamentos de grados, esquemas oficiales o tesis modelo aprobadas (PDF o DOCX). El motor de extracción procesará el texto y alimentará el corpus para evaluar la presencia de secciones obligatorias (Introducción, Objetivos, Metodología, etc.) y calcular la similitud semántica.
                            </p>
                        </div>
                    </div>

                    <!-- Dropzone -->
                    <div id="structuresDropzone" class="dropzone p-8 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 hover:bg-indigo-50/40 hover:border-indigo-400 transition cursor-pointer text-center">
                        <input type="file" id="structureFileInput" multiple accept=".pdf,.docx,.doc" class="hidden">
                        <div class="h-14 w-14 mx-auto mb-3 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-sm">
                            <i data-lucide="file-plus" class="w-7 h-7"></i>
                        </div>
                        <h4 class="text-sm font-bold text-slate-800">Haga clic o arrastre aquí los documentos de estructura</h4>
                        <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                            Formatos soportados: <strong>PDF</strong> y <strong>Word (DOCX)</strong>. Máximo 20 archivos por lote (hasta 20 MB por archivo).
                        </p>
                    </div>

                    <!-- Lista de archivos seleccionados -->
                    <div id="selectedFilesContainer" class="hidden space-y-3">
                        <div class="flex items-center justify-between">
                            <h5 class="text-xs font-bold uppercase text-slate-600 tracking-wider">Archivos listos para procesar</h5>
                            <button type="button" class="text-xs text-red-600 hover:underline" onclick="clearSelectedFiles()">Limpiar selección</button>
                        </div>
                        <ul id="selectedFilesList" class="space-y-2 max-h-48 overflow-y-auto divide-y divide-slate-100 bg-slate-50 p-3 rounded-xl border border-slate-200"></ul>

                        <div class="flex items-center justify-end gap-3 pt-2">
                            <button type="button" id="uploadStructuresBtn" class="btn btn-primary" onclick="submitStructureFiles()">
                                <i data-lucide="cpu" class="w-4 h-4"></i>
                                <span>Procesar y Agregar al Corpus IA</span>
                            </button>
                        </div>
                    </div>

                    <!-- Barra de progreso -->
                    <div id="uploadProgressContainer" class="hidden space-y-2">
                        <div class="flex justify-between text-xs text-slate-600 font-semibold">
                            <span id="uploadProgressText">Extrayendo texto y procesando secciones…</span>
                            <span id="uploadProgressPct">50%</span>
                        </div>
                        <div class="progress is-warning h-2 bg-slate-200 rounded-full overflow-hidden">
                            <span id="uploadProgressBar" style="width: 50%" class="h-full bg-indigo-600 transition-all duration-300"></span>
                        </div>
                    </div>

                    <!-- Resultado de la última carga -->
                    <div id="uploadFeedbackContainer" class="hidden"></div>
                </div>

                <!-- Tabla de Estructuras Registradas en el Corpus -->
                <div class="card p-6 bg-white border border-slate-200 shadow-sm space-y-4">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="layers" class="w-4 h-4 text-slate-600"></i>
                                Documentos de Estructura en el Corpus Activo
                            </h3>
                            <p class="text-xs text-slate-500">Listado de plantillas indexadas que sirven de base para contrastar los expedientes en evaluación.</p>
                        </div>
                        <span class="badge badge-neutral text-xs font-semibold" id="structuresCountBadge">0 registradas</span>
                    </div>

                    <div class="table-wrap overflow-x-auto">
                        <table class="table w-full text-left text-sm">
                            <thead>
                                <tr class="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase font-bold">
                                    <th class="py-3 px-4">Documento</th>
                                    <th class="py-3 px-4">Texto Extraído</th>
                                    <th class="py-3 px-4">Fecha de Carga</th>
                                    <th class="py-3 px-4">Vista Previa</th>
                                    <th class="py-3 px-4 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody id="structuresTableBody" class="divide-y divide-slate-100">
                                <tr>
                                    <td colspan="5" class="py-8 text-center text-slate-400 text-xs">
                                        <span class="spinner w-5 h-5 mx-auto mb-2"></span>
                                        Cargando documentos del corpus…
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- ============================================================== -->
            <!-- PESTAÑA 2: ENTRENAR POR MODELOS (RANDOM FOREST)                -->
            <!-- ============================================================== -->
            <div id="trainingTab" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnTraining" hidden>

                <!-- Métodos de entrenamiento -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

                    <!-- Modalidad 1: Entrenar con Histórico de la Base de Datos -->
                    <div class="card p-6 bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                        <div class="space-y-3">
                            <div class="h-10 w-10 rounded-xl bg-[#bbf7d0] text-[#14532d] flex items-center justify-center font-bold">
                                <i data-lucide="server" class="w-5 h-5"></i>
                            </div>
                            <h3 class="text-base font-bold text-slate-900">Entrenamiento con Histórico del Sistema</h3>
                            <p class="text-xs text-slate-500 leading-relaxed">
                                Utiliza los dictámenes registrados (APROBADO, OBSERVADO, RECHAZADO) junto con el número de observaciones y días transcurridos de las evaluaciones reales en la base de datos PostgreSQL de la UNHEVAL.
                            </p>

                            <div class="bg-[#f0fdf4]/60 border border-[#bbf7d0] rounded-xl p-3.5 space-y-2">
                                <div class="flex items-center justify-between text-xs">
                                    <span class="text-slate-600 font-semibold">Tesis con dictamen disponibles:</span>
                                    <span class="font-bold text-[#166534]" id="histTesisCount">0</span>
                                </div>
                                <div class="flex items-center justify-between text-xs">
                                    <span class="text-slate-600 font-semibold">Mínimo normativo para entrenar:</span>
                                    <span class="font-bold text-slate-700">4 expedientes</span>
                                </div>
                                <div class="flex items-center justify-between text-xs">
                                    <span class="text-slate-600 font-semibold">Parámetros analizados:</span>
                                    <span class="text-slate-600 text-[11px]">Observaciones, Días hábiles, Área</span>
                                </div>
                            </div>
                        </div>

                        <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
                            <span class="text-xs text-slate-400" id="histStatusText">Consultando base de datos…</span>
                            <button type="button" id="trainHistoricalBtn" class="btn btn-primary" onclick="trainWithHistorical()">
                                <i data-lucide="play" class="w-4 h-4"></i>
                                <span>Entrenar con Histórico</span>
                            </button>
                        </div>
                    </div>

                    <!-- Modalidad 2: Entrenar con Dataset Subido (CSV / JSON) -->
                    <div class="card p-6 bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                        <div class="space-y-3">
                            <div class="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                                <i data-lucide="file-spreadsheet" class="w-5 h-5"></i>
                            </div>
                            <h3 class="text-base font-bold text-slate-900">Entrenamiento con Dataset Externo (CSV)</h3>
                            <p class="text-xs text-slate-500 leading-relaxed">
                                Cargue un dataset de calibración en formato CSV con registros históricos. Útil para arranques iniciales o cuando se disponga de datos estadísticos de periodos anteriores.
                            </p>

                            <!-- Botón para descargar plantilla -->
                            <div class="flex items-center gap-2 pt-1">
                                <button type="button" class="btn btn-outline btn-sm text-xs" onclick="downloadCsvTemplate()">
                                    <i data-lucide="download" class="w-3.5 h-3.5"></i>
                                    <span>Descargar Plantilla CSV</span>
                                </button>
                                <span class="text-[11px] text-slate-400">Columnas: obs, días, área, aprobado</span>
                            </div>

                            <!-- Selector de CSV -->
                            <div class="space-y-1.5 pt-1">
                                <label for="csvDatasetFile" class="text-xs font-semibold text-slate-700 block">Archivo CSV de entrenamiento</label>
                                <input type="file" id="csvDatasetFile" accept=".csv"
                                       class="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 border border-slate-300 rounded-lg p-1.5">
                            </div>

                            <!-- Vista previa resumida -->
                            <div id="csvPreviewBox" class="hidden text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-600"></div>
                        </div>

                        <div class="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                            <button type="button" id="trainCsvBtn" class="btn btn-primary bg-emerald-600 hover:bg-emerald-700" onclick="trainWithCsv()">
                                <i data-lucide="upload" class="w-4 h-4"></i>
                                <span>Entrenar con Dataset</span>
                            </button>
                        </div>
                    </div>

                </div>

                <!-- Detalle y Metadatos del Modelo Entrenado + Botón de Reset -->
                <div class="card p-6 bg-white border border-slate-200 shadow-sm space-y-4">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <i data-lucide="info" class="w-4 h-4 text-slate-500"></i>
                                Parámetros del Modelo Activo
                            </h3>
                            <p class="text-xs text-slate-500">Detalles de persistencia y configuración de hiperparámetros.</p>
                        </div>
                        <button type="button" class="btn btn-outline btn-sm text-red-600 border-red-200 hover:bg-red-50" onclick="confirmResetModel()">
                            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                            <span>Restablecer a modelo sintético</span>
                        </button>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <span class="text-slate-400 font-semibold block uppercase text-[10px]">Algoritmo</span>
                            <span class="font-bold text-slate-800 text-sm" id="detailModelAlgo">RandomForestClassifier</span>
                        </div>
                        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <span class="text-slate-400 font-semibold block uppercase text-[10px]">Número de Estimadores</span>
                            <span class="font-bold text-slate-800 text-sm" id="detailEstimators">20 árboles</span>
                        </div>
                        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <span class="text-slate-400 font-semibold block uppercase text-[10px]">Fecha de Calibración</span>
                            <span class="font-bold text-slate-800 text-sm" id="detailTrainedAt">—</span>
                        </div>
                        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <span class="text-slate-400 font-semibold block uppercase text-[10px]">Persistencia en Disco</span>
                            <span class="font-bold text-slate-800 text-sm" id="detailPersisted">artifacts/model.joblib</span>
                        </div>
                    </div>
                </div>

            </div>

            <!-- ============================================================== -->
            <!-- PESTAÑA 3: SIMULADOR DE PREDICCIÓN                             -->
            <!-- ============================================================== -->
            <div id="simulatorTab" class="tab-panel space-y-6" role="tabpanel" aria-labelledby="tabBtnSimulator" hidden>
                <div class="card p-6 bg-white border border-slate-200 shadow-sm space-y-6">
                    <div class="border-b border-slate-100 pb-3">
                        <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
                            <i data-lucide="gauge" class="w-5 h-5 text-indigo-600"></i>
                            Simulador en Vivo de Predicción de Aprobación
                        </h2>
                        <p class="text-xs text-slate-500 mt-1">
                            Valide el comportamiento del modelo de Machine Learning ajustando los parámetros de una tesis ficticia para observar la probabilidad estimada de aprobación por el jurado.
                        </p>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                        <!-- Controles -->
                        <div class="space-y-5 bg-slate-50/70 p-5 rounded-2xl border border-slate-200">
                            <!-- Slider 1: Observaciones -->
                            <div class="space-y-1.5">
                                <div class="flex justify-between items-center text-xs font-semibold text-slate-700">
                                    <label for="simObs">Número de observaciones acumuladas:</label>
                                    <span class="badge badge-primary font-bold" id="simObsVal">2 obs.</span>
                                </div>
                                <input type="range" id="simObs" min="0" max="15" value="2"
                                       class="w-full accent-indigo-600 cursor-pointer"
                                       oninput="document.getElementById('simObsVal').textContent = this.value + ' obs.'; runSimulation();">
                                <div class="flex justify-between text-[10px] text-slate-400">
                                    <span>0 (Sin correcciones)</span>
                                    <span>15 (Observaciones críticas)</span>
                                </div>
                            </div>

                            <!-- Slider 2: Días transcurridos -->
                            <div class="space-y-1.5">
                                <div class="flex justify-between items-center text-xs font-semibold text-slate-700">
                                    <label for="simDays">Días transcurridos en revisión:</label>
                                    <span class="badge badge-warning font-bold" id="simDaysVal">8 días</span>
                                </div>
                                <input type="range" id="simDays" min="1" max="30" value="8"
                                       class="w-full accent-indigo-600 cursor-pointer"
                                       oninput="document.getElementById('simDaysVal').textContent = this.value + ' días'; runSimulation();">
                                <div class="flex justify-between text-[10px] text-slate-400">
                                    <span>1 día</span>
                                    <span>Plazo normativo: 15 días</span>
                                    <span>30 días</span>
                                </div>
                            </div>

                            <!-- Selector 3: Área temática -->
                            <div class="space-y-1.5">
                                <label for="simArea" class="text-xs font-semibold text-slate-700 block">Área temática de investigación:</label>
                                <select id="simArea" class="select text-xs" onchange="runSimulation()">
                                    <option value="1">1 — Ingeniería de Software y Sistemas de Información</option>
                                    <option value="2">2 — Inteligencia Artificial y Ciencia de Datos</option>
                                    <option value="3">3 — Redes de Comunicaciones y Seguridad Informática</option>
                                    <option value="4">4 — Tecnologías Emergentes e IoT</option>
                                </select>
                            </div>

                            <button type="button" class="btn btn-primary w-full" onclick="runSimulation()">
                                <i data-lucide="sparkles" class="w-4 h-4"></i>
                                <span>Ejecutar Simulación con IA</span>
                            </button>
                        </div>

                        <!-- Panel de Resultado Simulado -->
                        <div class="flex flex-col items-center justify-center p-8 bg-gradient-to-b from-indigo-50/50 to-white rounded-2xl border border-indigo-100 shadow-sm text-center min-h-[320px]">
                            <p class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Probabilidad Estimada de Aprobación</p>

                            <div class="relative my-4 flex items-center justify-center">
                                <div class="text-5xl font-black tracking-tight" id="simScoreText" style="color: #4f46e5;">—</div>
                            </div>

                            <div class="mt-2" id="simBadgeContainer">
                                <span class="badge badge-neutral text-xs px-3 py-1 font-bold" id="simBadge">Esperando simulación</span>
                            </div>

                            <p class="text-xs text-slate-500 mt-4 max-w-xs leading-relaxed" id="simExplanation">
                                Ajuste los controles a la izquierda para evaluar la probabilidad con el modelo activo.
                            </p>
                        </div>
                    </div>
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
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="modelos-ia.js?v=<?php echo @filemtime(__DIR__ . '/modelos-ia.js') ?: 1; ?>"></script>
