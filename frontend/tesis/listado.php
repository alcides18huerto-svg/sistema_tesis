<?php
$page_title = "Listado de Tesis";
$module_name = "Repositorio de Tesis";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div class="min-w-0">
                    <p class="eyebrow">Repositorio institucional</p>
                    <h1 class="page-title">Listado General de Tesis</h1>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <a href="registrar.php" class="btn btn-primary">
                        <i data-lucide="file-plus" class="w-4 h-4"></i>
                        <span>Nueva Tesis</span>
                    </a>
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
                <input type="text" id="searchInput" class="input" placeholder="Buscar título o autor…"
                    oninput="filterTheses()">
                <select id="statusFilter" class="select" onchange="filterTheses()">
                    <option value="">Todos los estados</option>
                    <option value="REGISTRADO">Registrado</option>
                    <option value="EN_REVISION">En Revisión</option>
                    <option value="APROBADO">Aprobado</option>
                    <option value="OBSERVADO">Observado</option>
                    <option value="RECHAZADO">Rechazado</option>
                </select>
            </div>

            <!-- Contador de resultados -->
            <p id="result-count" class="text-xs text-slate-500 mb-4"></p>

            <!-- Grid de tarjetas de tesis -->
            <div id="theses-grid" class="card-grid">
                <div class="col-span-full text-center py-8 text-slate-400">
                    <div class="text-2xl mb-2">⏳</div>
                    <p>Cargando expedientes desde el servidor…</p>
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
<script src="tesis.js?v=<?php echo @filemtime(__DIR__ . '/tesis.js') ?: 1; ?>"></script>
