<?php
/**
 * Centro de IA — UNHEVAL
 * Sólo las tres herramientas con endpoint real. Se retiraron las tarjetas
 * "fantasma" (Deep Learning, Visión, Visualización) que no tenían acción.
 */
$page_title  = 'Centro de Inteligencia Artificial';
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
                    <p class="eyebrow">Apoyo analítico · no sustituye el dictamen</p>
                    <h1 class="page-title">Centro de Inteligencia Artificial</h1>
                </div>
                <?php if (($_SESSION['userSession']['role'] ?? '') === 'ADMINISTRADOR'): ?>
                    <a href="../administrador/asistente-ia.php" class="btn btn-outline shrink-0">
                        <i data-lucide="sliders-horizontal" class="w-4 h-4"></i>
                        <span>Configurar asistente</span>
                    </a>
                <?php endif; ?>
            </div>

            <section class="card-grid" aria-label="Herramientas de IA">
                <a href="analisis-tesis.php" class="card card-pad space-y-4 block hover:border-[#bbf7d0] transition-colors">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="scan-text" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Análisis de texto</h3>
                            <p class="text-[11px] text-slate-500">Palabras clave y similitud</p>
                        </div>
                    </div>
                    <p class="text-[10px] font-semibold text-[#15803d]">NLTK · TF-IDF · Jaccard</p>
                </a>

                <a href="predicciones.php" class="card card-pad space-y-4 block hover:border-[#bbf7d0] transition-colors">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="trending-up" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Predicción de aprobación</h3>
                            <p class="text-[11px] text-slate-500">Estimación orientativa</p>
                        </div>
                    </div>
                    <p class="text-[10px] font-semibold text-[#15803d]">Random Forest</p>
                </a>

                <a href="estadisticas.php" class="card card-pad space-y-4 block hover:border-[#bbf7d0] transition-colors">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="chart-no-axes-column" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Estadísticas</h3>
                            <p class="text-[11px] text-slate-500">Indicadores y agrupamientos</p>
                        </div>
                    </div>
                    <p class="text-[10px] font-semibold text-[#15803d]">Pandas · K-Means</p>
                </a>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
