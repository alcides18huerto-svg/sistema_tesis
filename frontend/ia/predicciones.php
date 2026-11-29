<?php
$page_title  = 'Predicción con Machine Learning';
$module_name = 'Inteligencia Artificial';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Estimación orientativa · no sustituye el dictamen</p>
                    <h1 class="page-title">Predicción de aprobación</h1>
                </div>
                <a href="dashboard.php" class="btn btn-outline shrink-0">
                    <i data-lucide="arrow-left" class="w-4 h-4"></i><span>Panel IA</span>
                </a>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section class="card card-pad space-y-5">
                    <div class="section-title">
                        <i data-lucide="sliders-horizontal" class="w-4 h-4 text-[#14532d]"></i>
                        Datos del expediente
                    </div>
                    <div>
                        <label class="label" for="numObs">Observaciones previas</label>
                        <input type="number" id="numObs" class="input" value="2" min="0" max="20"
                               oninput="updateRangeLabel('numObs', 'lblObs')">
                        <p id="lblObs" class="text-[11px] text-slate-500 mt-1">2 observaciones registradas</p>
                    </div>
                    <div>
                        <label class="label" for="numDays">Días transcurridos</label>
                        <input type="range" id="numDays" value="8" min="1" max="15" class="w-full accent-[#14532d]"
                               oninput="updateRangeLabel('numDays', 'lblDays')">
                        <p id="lblDays" class="text-[11px] text-slate-500 mt-1">8 de 15 días hábiles</p>
                    </div>
                    <div>
                        <label class="label" for="area">Área temática</label>
                        <select id="area" class="select">
                            <option value="1">Inteligencia Artificial</option>
                            <option value="2">Ingeniería de Software</option>
                            <option value="3">Redes y Telecomunicaciones</option>
                            <option value="4">Base de Datos</option>
                        </select>
                    </div>
                    <button type="button" id="predictBtn" class="btn btn-primary w-full" onclick="runPrediction()">
                        <i data-lucide="sparkles" class="w-4 h-4"></i>
                        <span data-ia-label>Ejecutar predicción</span>
                    </button>
                    <p class="text-[10px] text-slate-400">POST /api/ai/predict · RandomForestClassifier</p>
                </section>

                <section class="card card-pad space-y-4" id="resultPanel">
                    <div class="section-title">
                        <i data-lucide="gauge" class="w-4 h-4 text-[#14532d]"></i>
                        Resultado del modelo
                    </div>
                    <div class="flex flex-col items-center gap-3 py-6">
                        <div id="predCircle" class="w-36 h-36 rounded-full flex items-center justify-center shadow-lg transition-all"
                             style="background:linear-gradient(135deg,#15803d,#0284c7)">
                            <span id="predScore" class="text-3xl font-black text-white">—</span>
                        </div>
                        <h2 id="predLabel" class="text-sm font-semibold text-slate-500">Sin calcular</h2>
                        <p id="predConf" class="text-[11px] text-slate-400"></p>
                    </div>
                </section>
            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js"></script>
<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="ia.js"></script>
