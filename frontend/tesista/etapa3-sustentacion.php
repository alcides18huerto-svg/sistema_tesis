<?php
/**
 * Etapa 3 — Sustentación de Tesis (Tesista).
 * Vista mínima, en este orden: en qué proceso está → qué debe subir → jurados asignados.
 */
$page_title  = 'Etapa 3: Sustentación de Tesis';
$module_name = 'Tesista — Etapa 3 de 3';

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
            <section id="e3Continuidad" class="hidden card card-pad">
                <div class="card-body">
                    <div class="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                        <span class="w-8 h-8 rounded-full bg-white border border-amber-200 flex items-center justify-center shrink-0">
                            <i data-lucide="lock" class="w-4 h-4 text-amber-600"></i>
                        </span>
                        <div class="min-w-0">
                            <p class="text-sm font-bold text-amber-800">Etapa bloqueada</p>
                            <p class="text-[11px] text-amber-700" id="e3ContinuidadMsg">Esperando aprobación de la Etapa 2</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 2. Qué debe subir -->
            <div id="e3ActionPanel" class="space-y-4"></div>

            <!-- 3. Jurados asignados -->
            <section class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" class="w-4 h-4 text-slate-500"></i>
                        Jurados asignados
                    </div>
                </div>
                <div class="card-body">
                    <div id="e3TeachersList" class="stack-sm">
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
    <script src="etapa3-sustentacion.js?v=<?php echo @filemtime(__DIR__ . '/etapa3-sustentacion.js') ?: 1; ?>"></script>
    <script>
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof checkSession === 'function') checkSession();
        Etapa3Sustentacion.init();
    });
    </script>
</div>
