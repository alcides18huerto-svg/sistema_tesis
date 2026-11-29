<?php
$page_title  = "Panel de Administración";
$module_name = "Administración del Sistema";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Control del sistema</p>
                    <h1 class="page-title">Configuración y control</h1>
                </div>
                <span class="badge badge-success shrink-0">
                    <span class="status-dot"></span> Sistema operativo
                </span>
            </div>

            <!-- Indicadores -->
            <div class="grid grid-3">
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark)">
                        <i data-lucide="users" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="totalUsersCount">—</p>
                        <p class="metric-label">Usuarios registrados</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-slate-100);color:var(--c-slate-700)">
                        <i data-lucide="book-open" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" id="totalThesesCount">—</p>
                        <p class="metric-label">Tesis registradas</p>
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                        <i data-lucide="timer" width="19" height="19"></i>
                    </div>
                    <div>
                        <p class="metric-value" style="font-size:1.125rem">Activo</p>
                        <p class="metric-label">Motor de 15 días hábiles</p>
                    </div>
                </div>
            </div>

            <!-- Flujo de responsables: quién hace qué, en qué orden -->
            <section class="card card-pad space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="section-title">
                        <i data-lucide="route" class="w-4 h-4 text-[#14532d]"></i>
                        Flujo de responsables
                    </div>
                    <span class="badge badge-neutral">Administración supervisa, no evalúa</span>
                </div>
                <ol class="flex flex-wrap items-center gap-2">
                    <li class="flex items-center gap-2">
                        <span class="w-7 h-7 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[11px] font-black text-[#166534]">1</span>
                        <span class="text-xs font-bold text-slate-700">Tesista</span>
                        <span class="text-[11px] text-slate-400 hidden sm:inline">registra y subsana</span>
                    </li>
                    <li><i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-300"></i></li>
                    <li class="flex items-center gap-2">
                        <span class="w-7 h-7 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[11px] font-black text-[#166534]">2</span>
                        <span class="text-xs font-bold text-slate-700">Secretaría</span>
                        <span class="text-[11px] text-slate-400 hidden sm:inline">valida y designa</span>
                    </li>
                    <li><i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-300"></i></li>
                    <li class="flex items-center gap-2">
                        <span class="w-7 h-7 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[11px] font-black text-[#166534]">3</span>
                        <span class="text-xs font-bold text-slate-700">Jurado</span>
                        <span class="text-[11px] text-slate-400 hidden sm:inline">dictamina</span>
                    </li>
                    <li><i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-300"></i></li>
                    <li class="flex items-center gap-2">
                        <span class="w-7 h-7 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[11px] font-black text-[#166534]">4</span>
                        <span class="text-xs font-bold text-slate-700">Secretaría / Dirección</span>
                        <span class="text-[11px] text-slate-400 hidden sm:inline">acta y grado</span>
                    </li>
                </ol>
            </section>

            <!-- Accesos rápidos -->
            <div class="grid grid-2">
                <a href="usuarios.php" class="card card-pad" style="display:block">
                    <div class="row gap-3">
                        <div class="metric-icon" style="background:var(--c-primary-light);color:var(--c-primary-dark)">
                            <i data-lucide="user-plus" width="18" height="18"></i>
                        </div>
                        <div>
                            <p class="text-sm font-bold" style="color:var(--c-slate-900)">Gestión de usuarios</p>
                        </div>
                    </div>
                </a>

                <a href="auditoria.php" class="card card-pad" style="display:block">
                    <div class="row gap-3">
                        <div class="metric-icon" style="background:var(--c-emerald-50);color:var(--c-emerald-700)">
                            <i data-lucide="shield-check" width="18" height="18"></i>
                        </div>
                        <div>
                            <p class="text-sm font-bold" style="color:var(--c-slate-900)">Auditoría</p>
                        </div>
                    </div>
                </a>

                <a href="supervision.php" class="card card-pad" style="display:block">
                    <div class="row gap-3">
                        <div class="metric-icon" style="background:var(--c-amber-50);color:var(--c-amber-700)">
                            <i data-lucide="activity" width="18" height="18"></i>
                        </div>
                        <div>
                            <p class="text-sm font-bold" style="color:var(--c-slate-900)">Supervisión global</p>
                        </div>
                    </div>
                </a>

                <a href="feriados.php" class="card card-pad" style="display:block">
                    <div class="row gap-3">
                        <div class="metric-icon" style="background:var(--c-slate-100);color:var(--c-slate-700)">
                            <i data-lucide="calendar-days" width="18" height="18"></i>
                        </div>
                        <div>
                            <p class="text-sm font-bold" style="color:var(--c-slate-900)">Feriados y plazos</p>
                        </div>
                    </div>
                </a>
            </div>

            <!-- Últimos logs -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="history" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Últimos registros de auditoría
                    </div>
                    <a href="auditoria.php" class="btn btn-ghost btn-sm">Ver todos</a>
                </div>

                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Acción</th>
                                <th class="col-actions">Origen</th>
                            </tr>
                        </thead>
                        <tbody id="recentAuditLogs">
                            <tr>
                                <td colspan="3" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando registros…
                                </td>
                            </tr>
                        </tbody>
                    </table>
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
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
