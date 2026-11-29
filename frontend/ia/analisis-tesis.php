<?php
$page_title  = 'Análisis de tesis por IA';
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
                    <p class="eyebrow">Herramienta de apoyo · sugerencia, no dictamen</p>
                    <h1 class="page-title">Análisis de texto y similitud</h1>
                </div>
                <a href="dashboard.php" class="btn btn-outline shrink-0">
                    <i data-lucide="arrow-left" class="w-4 h-4"></i><span>Panel IA</span>
                </a>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <!-- Palabras clave -->
                <section class="card card-pad space-y-4">
                    <div class="section-title">
                        <i data-lucide="scan-text" class="w-4 h-4 text-[#14532d]"></i>
                        Extracción de palabras clave
                    </div>
                    <div>
                        <label class="label" for="nlpTextInput">Texto o resumen de la tesis</label>
                        <textarea id="nlpTextInput" class="textarea" rows="5" placeholder="Pegue el resumen o título de la tesis…">Implementación de un sistema de inteligencia artificial y machine learning basado en redes neuronales y visión por computadora para la clasificación y análisis de datos en la gestión académica universitaria de la UNHEVAL.</textarea>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" class="btn btn-primary" onclick="analyzeKeywords()">
                            <i data-lucide="search" class="w-4 h-4"></i>
                            <span data-ia-label>Extraer palabras clave</span>
                        </button>
                        <button type="button" class="btn btn-outline" onclick="loadSampleAbstract()">
                            <i data-lucide="file-input" class="w-4 h-4"></i><span>Ejemplo</span>
                        </button>
                    </div>
                    <div class="border-t border-slate-100 pt-4 space-y-2">
                        <p class="eyebrow">Resultado</p>
                        <div id="wordCloudContainer"
                             class="rounded-xl bg-slate-50 border border-slate-200 p-4 min-h-[140px] flex flex-wrap items-center justify-center gap-3">
                            <span class="text-xs text-slate-400"><span class="spinner"></span> Analizando…</span>
                        </div>
                        <p id="wordCloudInfo" class="text-[11px] text-slate-500"></p>
                    </div>
                </section>

                <!-- Similitud -->
                <section class="card card-pad space-y-4">
                    <div class="section-title">
                        <i data-lucide="git-compare-arrows" class="w-4 h-4 text-[#14532d]"></i>
                        Similitud entre textos
                    </div>
                    <div>
                        <label class="label" for="simText1">Texto A</label>
                        <textarea id="simText1" class="textarea" rows="2">Sistema de gestión y revisión automatizada de expedientes de titulación mediante algoritmos de aprendizaje automático.</textarea>
                    </div>
                    <div>
                        <label class="label" for="simText2">Texto B</label>
                        <textarea id="simText2" class="textarea" rows="2">Implementación de un sistema web para el control normativo y evaluación de tesis usando machine learning en ingeniería.</textarea>
                    </div>
                    <button type="button" class="btn btn-primary w-full" onclick="analyzeSimilarity()">
                        <i data-lucide="ruler" class="w-4 h-4"></i>
                        <span data-ia-label>Calcular similitud</span>
                    </button>
                    <div id="simResult" class="hidden rounded-xl bg-slate-50 border border-slate-200 p-4"></div>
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
