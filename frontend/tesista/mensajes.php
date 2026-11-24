<?php
$page_title  = "Mis mensajes";
$module_name = "Portal del Tesista";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-4xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Comunicaciones</p>
                    <h1 class="page-title">Mis mensajes</h1>
                    <p class="page-subtitle">
                        Notificaciones del sistema sobre recepción de documentos, observaciones del jurado,
                        asignación de jurados y programación de sustentación.
                    </p>
                </div>
            </div>

            <section id="etapaMessages" class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="message-square" class="w-4 h-4 text-slate-500"></i>
                        Bandeja de mensajes
                    </div>
                    <div class="row gap-2">
                        <button type="button" class="btn btn-outline btn-sm" onclick="MensajesPanel.load()">
                            <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="MensajesPanel.markAll()">
                            <i data-lucide="check-check" width="14" height="14"></i><span>Marcar todo como leído</span>
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <div id="etapaMessagesList" class="stack-sm">
                        <p class="text-xs text-slate-400 text-center py-4"><span class="spinner"></span> Cargando mensajes…</p>
                    </div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/mensajes.js?v=<?php echo @filemtime(__DIR__ . '/../js/mensajes.js') ?: 1; ?>"></script>
