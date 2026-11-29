<?php
/**
 * Reportes institucionales — UNHEVAL
 * Mismo layout que el resto del sistema: sidebar + header + main.
 * Los PDF se generan en el backend (/api/reports/pdf/<tipo>).
 */
$page_title  = 'Reportes institucionales';
$module_name = 'Reportes';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Dirección de Posgrado · Decanato</p>
                    <h1 class="page-title">Reportes institucionales</h1>
                </div>
                <span class="badge badge-success shrink-0">
                    <span class="status-dot"></span> Datos en vivo
                </span>
            </div>

            <section class="card-grid" aria-label="Tipos de reporte">
                <article class="card card-pad space-y-4">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="folder-check" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Expedientes</h3>
                            <p class="text-[11px] text-slate-500">Estado y etapa de cada tesis</p>
                        </div>
                    </div>
                    <button type="button" class="btn btn-primary w-full" data-report="expedientes">
                        <i data-lucide="download" class="w-4 h-4"></i>
                        <span data-report-label>Generar PDF</span>
                    </button>
                </article>

                <article class="card card-pad space-y-4">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="chart-no-axes-column" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Estadístico</h3>
                            <p class="text-[11px] text-slate-500">Indicadores de gestión por etapa</p>
                        </div>
                    </div>
                    <button type="button" class="btn btn-primary w-full" data-report="estadisticas">
                        <i data-lucide="download" class="w-4 h-4"></i>
                        <span data-report-label>Generar PDF</span>
                    </button>
                </article>

                <article class="card card-pad space-y-4">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                            <i data-lucide="alarm-clock" class="w-4 h-4 text-amber-700"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Plazos</h3>
                            <p class="text-[11px] text-slate-500">Semáforo de 15 días hábiles</p>
                        </div>
                    </div>
                    <button type="button" class="btn btn-primary w-full" data-report="plazos">
                        <i data-lucide="download" class="w-4 h-4"></i>
                        <span data-report-label>Generar PDF</span>
                    </button>
                </article>

                <article class="card card-pad space-y-4">
                    <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <i data-lucide="shield-check" class="w-4 h-4 text-slate-600"></i>
                        </span>
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-slate-900">Auditoría</h3>
                            <p class="text-[11px] text-slate-500">Trazabilidad de acciones</p>
                        </div>
                    </div>
                    <button type="button" class="btn btn-primary w-full" data-report="auditoria">
                        <i data-lucide="download" class="w-4 h-4"></i>
                        <span data-report-label>Generar PDF</span>
                    </button>
                </article>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js"></script>
<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="reportes.js"></script>
