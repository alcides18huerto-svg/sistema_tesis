<?php
$page_title = "Registrar Tesis";
$module_name = "Nuevo Expediente";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in" style="max-width:760px;">

            <div class="flex items-center justify-between gap-3 mb-2">
                <div class="min-w-0">
                    <p class="eyebrow">Repositorio institucional</p>
                    <h1 class="page-title">Registrar Nueva Tesis</h1>
                    <p class="page-subtitle">
                        Crea el expediente de tesis y sus requisitos administrativos (Mesa de Partes).
                    </p>
                </div>
                <a href="listado.php" class="btn btn-outline">
                    <i data-lucide="arrow-left" class="w-4 h-4"></i>
                    <span>Volver al listado</span>
                </a>
            </div>

            <section class="card card-pad">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-plus" class="w-4 h-4 text-slate-400"></i>
                        Datos del Expediente
                    </div>
                </div>
                <div class="card-body space-y-4">
                    <form id="registerForm" novalidate>
                        <div class="row gap-2">
                            <label class="label">Título de la Tesis</label>
                            <input type="text" id="regTitle" class="input" placeholder="Título completo de la tesis" required>
                        </div>
                        <div class="grid grid-2">
                            <div>
                                <label class="label">Código del Estudiante</label>
                                <input type="text" id="regStudentCode" class="input" placeholder="Ej: 2019050123" required>
                            </div>
                            <div>
                                <label class="label">Escuela / Programa</label>
                                <input type="text" id="regSchool" class="input" placeholder="Ej: Psicología Clínica">
                            </div>
                        </div>
                        <div class="row gap-2">
                            <label class="label">Docente Asesor (nombre)</label>
                            <input type="text" id="regAdvisor" class="input" placeholder="Nombre del asesor propuesto">
                        </div>
                        <div class="row gap-2">
                            <label class="label">Número de Expediente (opcional)</label>
                            <input type="text" id="regExpediente" class="input" placeholder="Ej: EXP-2026-001">
                        </div>
                        <div class="row gap-2 mt-2">
                            <button type="submit" class="btn btn-primary">
                                <i data-lucide="save" class="w-4 h-4"></i>
                                <span>Registrar Expediente</span>
                            </button>
                        </div>
                    </form>
                    <div id="regResult" class="mt-3 text-sm"></div>
                </div>
            </section>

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
