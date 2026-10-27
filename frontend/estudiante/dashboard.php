<?php
$page_title  = "Mi Estado - Estudiante";
$module_name = "Portal del Estudiante";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Saludo -->
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="min-w-0">
                    <p class="eyebrow">Portal del tesista</p>
                    <h1 class="page-title" id="studentGreeting">Hola, estudiante</h1>
                    <p class="page-subtitle">Bienvenido a tu panel de control de tesis UNHEVAL.</p>
                </div>
                <span class="badge badge-success shrink-0">
                    <span class="status-dot"></span> Matrícula activa 2026-I
                </span>
            </div>

            <!-- Estado actual -->
            <section class="card relative overflow-hidden">
                <div class="absolute inset-y-0 left-0 w-1.5 bg-amber-500" id="statusAccent"></div>
                <div class="card-body flex flex-col md:flex-row md:items-center justify-between gap-6 pl-6">
                    <div class="space-y-2 min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="eyebrow">Estado actual</span>
                            <h2 class="text-base sm:text-lg font-bold text-slate-900" id="studentStatusBannerTitle">
                                Cargando…
                            </h2>
                        </div>
                        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl"
                           id="studentStatusBannerDesc">
                            Consultando el estado de tu expediente…
                        </p>
                    </div>

                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                        <a href="seguimiento.php" class="btn btn-primary">
                            <i data-lucide="clock" class="w-4 h-4"></i>
                            <span>Ver línea de tiempo</span>
                        </a>
                        <a href="historial.php" class="btn btn-outline">
                            <i data-lucide="history" class="w-4 h-4"></i>
                            <span>Historial</span>
                        </a>
                        <a href="expediente.php" class="btn btn-outline">
                            <i data-lucide="file-plus-2" class="w-4 h-4"></i>
                            <span>Nueva solicitud</span>
                        </a>
                    </div>
                </div>
            </section>

            <!-- Documentos y jurados -->
            <div class="grid-2">

                <section class="card">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="folder-check" class="w-4 h-4 text-slate-500"></i>
                            Mis documentos oficiales
                        </div>
                        <span class="text-[11px] font-medium text-slate-400">Cargados por Secretaría</span>
                    </div>
                    <div class="card-body">
                        <ul id="studentDocsList" class="stack-sm">
                            <li class="text-xs text-slate-400 text-center py-4">Cargando documentos…</li>
                        </ul>
                    </div>
                </section>

                <section class="card">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="users-2" class="w-4 h-4 text-slate-500"></i>
                            Jurado evaluador designado
                        </div>
                        <span class="text-[11px] font-medium text-slate-400">Terna docente</span>
                    </div>
                    <div class="card-body">
                        <ul id="studentJuriesList" class="stack-sm">
                            <li class="text-xs text-slate-400 text-center py-4">Cargando jurados…</li>
                        </ul>
                    </div>
                </section>

            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo time(); ?>"></script>
<script src="../js/auth.js?v=<?php echo time(); ?>"></script>
<script src="estudiante.js?v=<?php echo time(); ?>"></script>
