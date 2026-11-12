<?php
$page_title  = "Ver Expediente";
$module_name = "Detalle del Expediente";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in" id="verExpedienteWrap">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="row items-start gap-3 min-w-0">
                    <div class="btn-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark);border:1px solid #bfdbfe">
                        <i data-lucide="folder-open" width="18" height="18"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="eyebrow">Detalle del expediente</p>
                        <h1 class="page-title" id="verExpTitle">Cargando expediente…</h1>
                        <p class="page-subtitle" id="verExpSubtitle">
                            Consulte la información completa, los docentes asignados y los documentos del expediente.
                        </p>
                    </div>
                </div>
                <a href="expedientes.php" class="btn btn-outline shrink-0">
                    <i data-lucide="arrow-left" width="16" height="16"></i>
                    <span>Volver al listado</span>
                </a>
            </div>

            <!-- Contenido principal -->
            <div class="grid grid-2">

                <!-- Datos del expediente -->
                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="file-text" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Información del expediente
                        </div>
                    </div>
                    <div class="card-body stack" id="expedienteInfoBox">
                        <p class="text-muted text-center" style="padding:2rem">
                            <span class="spinner"></span> Cargando información…
                        </p>
                    </div>
                </section>

                <!-- Docentes asignados (jurados) -->
                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="users" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Docentes asignados al expediente
                            <span class="badge badge-neutral" id="juradosCount">0</span>
                        </div>
                    </div>
                    <div class="card-body stack" id="juradosBox">
                        <p class="text-muted text-center" style="padding:2rem">
                            <span class="spinner"></span> Cargando docentes…
                        </p>
                    </div>
                </section>

            </div>

            <!-- Documentos -->
            <section class="panel">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="paperclip" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Documentos del expediente
                        <span class="badge badge-neutral" id="documentosCount">0</span>
                    </div>
                </div>
                <div class="card-body" id="documentosBox">
                    <p class="text-muted text-center" style="padding:2rem">
                        <span class="spinner"></span> Cargando documentos…
                    </p>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="secretaria.js?v=<?php echo @filemtime(__DIR__ . '/secretaria.js') ?: 1; ?>"></script>
