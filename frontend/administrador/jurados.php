<?php
$page_title  = "Catálogo de Docentes";
$module_name = "Catálogo de Docentes";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Plana docente</p>
                    <h1 class="page-title">Catálogo de docentes</h1>
                    <p class="page-subtitle">
                        Docentes habilitados para integrar las ternas evaluadoras.
                        Los <strong>principales</strong> siempre revisan; de los
                        <strong>auxiliares</strong> y <strong>auditores</strong> se elige uno de cada categoría al azar.
                    </p>
                </div>
                <a href="usuarios.php" class="btn btn-primary shrink-0">
                    <i data-lucide="user-plus" width="16" height="16"></i>
                    <span>Registrar jurado</span>
                </a>
            </div>

            <div class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="graduation-cap" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Docentes registrados
                        <span class="badge badge-neutral" id="juradosCount">0</span>
                    </div>
                    <div id="juradosCategorySummary" class="row gap-2 row-wrap"></div>
                </div>
                <div class="card-body">
                    <div id="juradosGrid" class="card-grid">
                        <p class="text-muted" style="padding:.75rem">
                            <span class="spinner"></span> Cargando docentes…
                        </p>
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
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
