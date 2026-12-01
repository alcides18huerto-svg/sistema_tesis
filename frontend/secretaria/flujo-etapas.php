<?php
/**
 * Control global de etapas — Secretaría.
 * Una sola vista de control; el flujo individual vive en ver-expediente.php.
 */
$page_title  = 'Control de etapas — Secretaría';
$module_name = 'Portal Secretaría';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Control de etapas</h1>
                    <p class="page-subtitle">Vista global del avance por etapas. Secretaría da seguimiento al flujo entre tesista y jurado; el detalle operativo se gestiona en cada expediente.</p>
                </div>
                <a href="expedientes.php" class="btn btn-outline shrink-0">
                    <i data-lucide="folder" class="w-4 h-4"></i>
                    <span>Expedientes</span>
                </a>
            </div>

            <!-- Tabla global: un renglón por expediente, con acceso al detalle -->
            <div id="controlEtapasSecretaria"></div>
        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/control-etapas-secretaria.js?v=<?php echo @filemtime(__DIR__ . '/../js/control-etapas-secretaria.js') ?: 1; ?>"></script>
