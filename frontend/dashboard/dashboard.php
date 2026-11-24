<?php 
$page_title = "Dashboard";
$module_name = "Panel General";

include '../includes/header.php'; 
include '../includes/sidebar.php'; 
?>

<!-- Envoltorio principal adaptable al sidebar de 64 (256px) -->
<div class="lg:ml-64 min-h-screen flex flex-col overflow-x-hidden pb-20 lg:pb-0">

    <!-- Navbar Superior -->
    <?php include '../includes/navbar.php'; ?>

    <!-- Área de contenido dinámico -->
    <main class="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6">

            <!-- KPI Cards — llenadas dinámicamente por JS -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2" id="kpi-total">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">Tesis Registradas</span>
                        <span class="text-2xl">📚</span>
                    </div>
                    <h2 class="text-3xl font-extrabold text-[#14532d]" id="val-total">
                        <span class="kpi-spinner">⏳</span>
                    </h2>
                    <p class="text-xs text-slate-500" id="val-total-sub">Cargando...</p>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2" id="kpi-revision">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">En Revisión</span>
                        <span class="text-2xl">⏱️</span>
                    </div>
                    <h2 class="text-3xl font-extrabold text-amber-500" id="val-revision">
                        <span class="kpi-spinner">⏳</span>
                    </h2>
                    <p class="text-xs text-slate-500" id="val-revision-sub">Por evaluar</p>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2" id="kpi-aprobadas">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">Aprobadas</span>
                        <span class="text-2xl">✅</span>
                    </div>
                    <h2 class="text-3xl font-extrabold text-emerald-600" id="val-aprobadas">
                        <span class="kpi-spinner">⏳</span>
                    </h2>
                    <p class="text-xs text-slate-500">Histórico</p>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2" id="kpi-vencidas">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">Evaluaciones Vencidas</span>
                        <span class="text-2xl">🚨</span>
                    </div>
                    <h2 class="text-3xl font-extrabold text-red-600" id="val-vencidas">
                        <span class="kpi-spinner">⏳</span>
                    </h2>
                    <p class="text-xs text-slate-500">Fuera de plazo</p>
                </div>

            </div>

            <!-- Actividad Reciente — lista de tesis -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h3 class="font-bold text-slate-900 text-sm sm:text-base">Tesis Recientes</h3>
                    <button type="button" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#f0fdf4] text-[#166534] hover:bg-[#bbf7d0] font-semibold text-xs transition-colors" onclick="window.location.href='../tesis/listado.php'">
                        <span>Ver todas</span>
                        <span>→</span>
                    </button>
                </div>
                <div id="recent-theses-list" class="space-y-3">
                    <p class="text-xs text-slate-400 text-center py-6">⏳ Cargando datos del servidor...</p>
                </div>
            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js"></script>
<script src="../js/api.js"></script>
<script src="../js/services/documentService.js"></script>
<script src="../js/services/stageService.js"></script>
<script src="../js/services/thesisService.js"></script>
<script src="../js/services/userService.js"></script>
<script src="../js/services/juryService.js"></script>
<script src="../js/services/reportService.js"></script>
<script src="../js/services/notificationService.js"></script>
<script src="../js/auth.js"></script>
<script src="dashboard.js"></script>
