<?php
$page_title  = 'Estadísticas con IA';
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
                    <p class="eyebrow">Indicadores históricos · Pandas / NumPy</p>
                    <h1 class="page-title">Estadísticas de evaluación</h1>
                </div>
                <div class="row gap-2 shrink-0">
                    <button type="button" class="btn btn-outline" onclick="loadAIStats()">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i><span>Actualizar</span>
                    </button>
                    <a href="dashboard.php" class="btn btn-outline">
                        <i data-lucide="arrow-left" class="w-4 h-4"></i><span>Panel IA</span>
                    </a>
                </div>
            </div>

            <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <article class="card card-pad">
                    <p class="eyebrow">Media días</p>
                    <p class="text-2xl font-black text-[#14532d] mt-1" id="mediaDias">—</p>
                </article>
                <article class="card card-pad">
                    <p class="eyebrow">Desv. estándar</p>
                    <p class="text-2xl font-black text-slate-700 mt-1" id="desvDias">—</p>
                </article>
                <article class="card card-pad">
                    <p class="eyebrow">Tasa aprobación</p>
                    <p class="text-2xl font-black text-emerald-600 mt-1" id="tasaAprobacion">—</p>
                </article>
                <article class="card card-pad">
                    <p class="eyebrow">Tasa observación</p>
                    <p class="text-2xl font-black text-amber-600 mt-1" id="tasaObservacion">—</p>
                </article>
            </section>

            <section class="card card-pad space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="section-title">
                        <i data-lucide="chart-no-axes-column" class="w-4 h-4 text-[#14532d]"></i>
                        Distribución por resultado
                    </div>
                    <span id="correlacion" class="text-[11px] text-slate-500">Calculando…</span>
                </div>
                <div class="space-y-4">
                    <div>
                        <div class="flex items-center justify-between text-xs mb-1">
                            <span class="font-semibold text-slate-700">Aprobado</span>
                            <span id="textAprobados" class="text-emerald-600 font-bold">—</span>
                        </div>
                        <div class="progress h-2"><span id="barAprobados" class="bg-emerald-600" style="width:0%"></span></div>
                    </div>
                    <div>
                        <div class="flex items-center justify-between text-xs mb-1">
                            <span class="font-semibold text-slate-700">Observado</span>
                            <span id="textObservados" class="text-amber-600 font-bold">—</span>
                        </div>
                        <div class="progress h-2"><span id="barObservados" class="bg-amber-500" style="width:0%"></span></div>
                    </div>
                    <div>
                        <div class="flex items-center justify-between text-xs mb-1">
                            <span class="font-semibold text-slate-700">Rechazado</span>
                            <span id="textRechazados" class="text-red-600 font-bold">—</span>
                        </div>
                        <div class="progress h-2"><span id="barRechazados" class="bg-red-600" style="width:0%"></span></div>
                    </div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js"></script>
<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="ia.js"></script>
