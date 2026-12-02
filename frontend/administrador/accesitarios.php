<?php
$page_title  = "Restricción de accesitarios";
$module_name = "Configuración";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-3xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Restricción de accesitarios</h1>
                </div>
            </div>

            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Accesitarios por tesis
                    </div>
                </div>
                <div class="card-body space-y-4">
                    <p class="text-muted" style="font-size:.875rem">
                        Cada terna debe registrar obligatoriamente un <strong>Accesitario 1</strong>
                        y un <strong>Accesitario 2</strong>. Ambos quedan en reserva y no pueden
                        ver ni evaluar el expediente hasta que Secretaría los active formalmente.
                    </p>

                    <div class="alert alert-info">
                        <i data-lucide="shield-check" width="16" height="16"></i>
                        <div>
                            <strong>Configuración institucional fija</strong>
                            <p class="text-muted" style="font-size:.8rem;margin-top:.2rem">
                                Máximo y mínimo: 2 accesitarios por tesis.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();
    if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
});
</script>
