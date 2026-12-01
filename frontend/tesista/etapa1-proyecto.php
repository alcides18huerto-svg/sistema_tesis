<?php
/**
 * Etapa 1 — Proyecto de Tesis (Tesista).
 * Vista mínima, en este orden: en qué proceso está → qué debe subir → jurados asignados.
 */
$page_title  = 'Etapa 1: Proyecto de Tesis';
$module_name = 'Tesista — Etapa 1 de 3';

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="tesista-shell lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-3xl mx-auto space-y-5 animate-fade-in">

            <!-- 1. En qué proceso está -->
            <div id="expedienteHeader"></div>

            <!-- Mensaje de la etapa -->
            <section id="e1Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="flex items-center gap-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3">
                        <span class="w-8 h-8 rounded-full bg-white border border-[#bbf7d0] flex items-center justify-center shrink-0">
                            <i data-lucide="shield-check" class="w-4 h-4 text-[#14532d]"></i>
                        </span>
                        <div class="min-w-0">
                            <p class="text-sm font-bold text-[#166534]">Etapa habilitada</p>
                            <p class="text-[11px] text-[#15803d]">Suba los documentos indicados y envíe el proyecto a revisión.</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 2. Qué debe subir -->
            <div id="e1ActionPanel" class="space-y-4"></div>

            <!-- 3. Jurados asignados -->
            <section class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" class="w-4 h-4 text-slate-500"></i>
                        Jurados asignados
                    </div>
                </div>
                <div class="card-body">
                    <div id="e1TeachersList" class="stack-sm">
                        <p class="text-xs text-slate-400">Cargando…</p>
                    </div>
                </div>
            </section>

        </div>
    </main>

    <?php include '../includes/footer.php'; ?>
    <script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
    <script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
    <script src="../js/services/documentService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
    <script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
    <script src="../js/expediente-ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/expediente-ui.js') ?: 1; ?>"></script>
    <script src="../js/stage-documents.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-documents.js') ?: 1; ?>"></script>
    <script src="etapa1-proyecto.js?v=<?php echo @filemtime(__DIR__ . '/etapa1-proyecto.js') ?: 1; ?>"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa1Proyecto.init();
    });
    </script>
</div>
