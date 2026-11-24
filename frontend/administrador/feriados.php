<?php
$page_title  = "Calendario de Feriados";
$module_name = "Configuración del Sistema";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Parámetros normativos</p>
                    <h1 class="page-title">Feriados y días no laborables</h1>
                    <p class="page-subtitle">
                        Estas fechas se descuentan del cálculo de los <strong>15 días hábiles</strong>
                        de revisión y subsanación. Se excluyen además sábados y domingos.
                    </p>
                </div>
                <span class="badge badge-success shrink-0">
                    <span class="status-dot"></span> Motor activo
                </span>
            </div>

            <!-- Indicador del plazo base configurado -->
            <section class="card card-pad row items-center gap-4 flex-wrap">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="status-dot" style="background:#166534"></span>
                    <span class="font-bold text-[#14532d]" id="holidayBaseDays">Plazo base del sistema: 15 días hábiles</span>
                </div>
                <div class="flex items-center gap-4 text-xs text-slate-500 min-w-0">
                    <span class="flex items-center gap-2"><i data-lucide="badge-check-2" class="w-3.5 h-3.5"></i>Feriados registrados: <strong class="font-semibold" id="holidaysTotalCount">0</strong></span>
                    <span class="flex items-center gap-2"><i data-lucide="calendar-clock" class="w-3.5 h-3.5"></i>Último actualizado: <span id="holidayBaseDaysUpdated" class="font-semibold">—</span></span>
                </div>
                <button type="button" class="btn btn-outline btn-sm ml-auto" onclick="loadCalendarConfig()" title="Recargar indicadores">
                    <i data-lucide="refresh-cw" width="13" height="13"></i><span>Actualizar indicadores</span>
                </button>
            </section>

            <div class="grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-6">

                <!-- Alta de feriado -->
                <section class="panel">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="calendar-plus" width="17" height="17" style="color:var(--c-primary)"></i>
                            Registrar fecha
                        </div>
                    </div>
                    <div class="card-body stack">
                        <form id="holidayForm" class="stack">
                            <div class="field">
                                <label for="holidayDate" class="label">Fecha *</label>
                                <input type="date" id="holidayDate" class="input" required>
                            </div>
                            <div class="field">
                                <label for="holidayDescription" class="label">Descripción *</label>
                                <input type="text" id="holidayDescription" class="input" maxlength="100"
                                       placeholder="Ej: Fiestas Patrias" required>
                            </div>
                            <div class="field">
                                <label for="holidayScope" class="label">Alcance *</label>
                                <select id="holidayScope" class="select">
                                    <option value="NACIONAL">Nacional (Perú)</option>
                                    <option value="REGIONAL_HUANUCO">Regional (Huánuco)</option>
                                    <option value="INSTITUCIONAL">Institucional (UNHEVAL)</option>
                                </select>
                            </div>
                            <button type="submit" class="btn btn-primary btn-block">
                                <i data-lucide="plus-circle" width="15" height="15"></i>
                                <span>Agregar al calendario</span>
                            </button>
                        </form>
                        <div class="alert alert-info">
                            <i data-lucide="info" width="16" height="16"></i>
                            <p>El cambio surge efecto inmediato en todos los plazos pendientes.</p>
                        </div>
                    </div>
                </section>

                <!-- Listado -->
                <section class="card card-flush">
                    <div class="card-header">
                        <div class="section-title">
                            <i data-lucide="calendar-days" width="17" height="17" style="color:var(--c-slate-500)"></i>
                            Calendario registrado
                            <span class="badge badge-neutral" id="holidaysCount">0</span>
                        </div>
                        <div class="row gap-2 row-wrap">
                            <input type="search" id="holidaySearch" class="input"
                                   placeholder="Buscar feriado…" style="min-width:11rem"
                                   aria-label="Buscar feriado">
                            <select id="holidayScopeFilter" class="select" style="width:auto"
                                    aria-label="Filtrar por alcance">
                                <option value="">Todos los alcances</option>
                                <option value="NACIONAL">Nacional</option>
                                <option value="REGIONAL_HUANUCO">Regional (Huánuco)</option>
                                <option value="INSTITUCIONAL">Institucional</option>
                            </select>
                            <button type="button" id="holidaysReloadBtn" class="btn btn-outline btn-sm">
                                <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                            </button>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="table">
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Descripción</th>
                                    <th>Alcance</th>
                                    <th class="col-actions">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="holidaysTbody">
                                <tr><td colspan="4" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando calendario…
                                </td></tr>
                            </tbody>
                        </table>
                    </div>

                    <!-- Paginación: evita que el calendario estire la página -->
                    <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/50">
                        <span id="holidaysPageInfo" class="text-xs text-slate-500" aria-live="polite"></span>
                        <div id="holidaysPagination" class="flex flex-wrap items-center gap-1"></div>
                    </div>
                </section>
            </div>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
