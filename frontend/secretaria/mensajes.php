<?php
$page_title  = 'Mensajes — Secretaría';
$module_name = 'Mensajes';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Mensajes</h1>
                    <p class="page-subtitle">Comunicación de Secretaría con cada tesista y seguimiento de sus consultas.</p>
                </div>
            </div>

            <div id="mensajeriaRoot"></div>
        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="../js/mensajeria.js?v=<?php echo @filemtime(__DIR__ . '/../js/mensajeria.js') ?: 1; ?>"></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    if (window.Mensajeria) {
        Mensajeria.mount({ containerId: 'mensajeriaRoot' });
    }
});
</script>
