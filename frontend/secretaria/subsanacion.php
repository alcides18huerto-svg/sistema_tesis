<?php
$page_title  = 'Subsanación — Secretaría';
$module_name = 'Subsanación';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Subsanación</h1>
                    <p class="page-subtitle">Tesis observadas o rechazadas que requieren corrección y nuevo seguimiento.</p>
                </div>
                <a href="expedientes.php" class="btn btn-outline shrink-0">
                    <i data-lucide="folder" class="w-4 h-4"></i>
                    <span>Expedientes</span>
                </a>
            </div>

            <div id="subsanacionSecretaria"></div>
        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/subsanacion-secretaria.js?v=<?php echo @filemtime(__DIR__ . '/../js/subsanacion-secretaria.js') ?: 1; ?>"></script>
