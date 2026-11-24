<?php
$page_title  = "Dashboard del Jurado";
$module_name = "Portal del Jurado Evaluador";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Espacio académico</p>
                    <h1 class="page-title">Panel del jurado evaluador</h1>
                    <p class="page-subtitle">
                        Consulte únicamente las tesis en las que participa, con el estado de sus tres etapas,
                        sus observaciones, dictámenes y plazos.
                    </p>
                </div>
            </div>

            <div id="controlEtapasJurado"></div>

            <div class="flex justify-end">
                <a href="listado.php" class="btn btn-outline btn-sm">
                    <i data-lucide="inbox" width="14" height="14"></i><span>Ir a la bandeja de evaluación</span>
                </a>
            </div>
        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/control-etapas-jurado.js?v=<?php echo @filemtime(__DIR__ . '/../js/control-etapas-jurado.js') ?: 1; ?>"></script>
