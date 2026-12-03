<?php
$page_title  = "Agenda de Sustentaciones";
$module_name = "Calendario de Graduación";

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
                    <h1 class="page-title">Agenda de Sustentaciones</h1>
                    <p class="page-subtitle">Programación y cierre de sustentaciones. Aquí Secretaría coordina la fecha, registra el acta y cierra el proceso entre tesista y jurado.</p>
                </div>
                <button type="button" id="agendaProgramarBtn" class="btn btn-primary shrink-0">
                    <i data-lucide="calendar-plus" width="16" height="16"></i>
                    <span>Programar sustentación</span>
                </button>
            </div>


            <!-- Controles: búsqueda + orden -->
            <div class="agenda-controls">
                <input type="search" id="agendaSearch" class="input" style="min-width:16rem"
                       placeholder="Buscar expediente, tesista, enlace o acta…" aria-label="Buscar en agenda">
                <select id="agendaSort" class="select" style="width:auto" aria-label="Orden">
                    <option value="ASC">Más próxima primero</option>
                    <option value="DESC">Desde la fecha (correspondiente primero)</option>
                </select>
                <span class="badge badge-neutral" id="agendaCount">0</span>
                <button type="button" class="btn btn-outline btn-sm" id="agendaRefresh"
                        onclick="loadAgenda()" title="Volver a cargar">
                    <i data-lucide="refresh-cw" width="14" height="14"></i><span>Actualizar</span>
                </button>
            </div>

            <!-- Tabla de la agenda -->
            <section class="card card-pad">
                <div class="table-wrap">
                    <table class="table is-compact" id="agendaTable">
                        <thead>
                            <tr>
                                <th>Expediente</th>
                                <th>Tesista</th>
                                <th>Fecha / hora</th>
                                <th>Modalidad</th>
                                <th>Lugar o enlace</th>
                                <th>Estado</th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="agendaList">
                            <tr><td colspan="7" class="text-center text-muted" style="padding:2rem">
                                <span class="spinner"></span> Cargando agenda…
                            </td></tr>
                        </tbody>
                    </table>
                </div>
                <div id="agendaPagination" class="mt-2"></div>
            </section>

        </div>
    </main>
</div>

<!-- Modal: programar sustentación -->
<div id="agendaProgramarModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
     role="dialog" aria-modal="true" aria-labelledby="agendaProgramarTitle">
    <div class="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <div class="section-title"><i data-lucide="calendar-plus" width="17" height="17" style="color:var(--c-primary)"></i> Programar sustentación</div>
            <button type="button" class="btn btn-outline btn-icon btn-sm" onclick="closeAgendaProgramar()" aria-label="Cerrar"><i data-lucide="x" width="16" height="16"></i></button>
        </div>
        <form id="agendaProgramarForm" onsubmit="return programarSustentacion(event)" class="stack-sm" style="padding:1.25rem">
            <div class="field">
                <label for="agendaThesis" class="label">Expediente *</label>
                <select id="agendaThesis" name="agendaThesis" class="select" data-agenda="thesis" required></select>
            </div>
            <div id="agendaThesisDetail" class="hidden rounded-xl border border-slate-200 bg-slate-50 p-3"></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="field">
                    <label for="agendaDate" class="label">Fecha y hora *</label>
                    <input type="datetime-local" id="agendaDate" name="agendaDate" class="input" required>
                </div>
                <div class="field">
                    <label for="agendaModality" class="label">Modalidad</label>
                    <select id="agendaModality" name="agendaModality" class="select">
                        <option value="PRESENCIAL">Presencial</option>
                        <option value="ZOOM">Zoom</option>
                        <option value="TEAMS">Teams</option>
                        <option value="EN_LINEA">En línea</option>
                    </select>
                </div>
            </div>
            <div class="field">
                <label for="agendaLocation" class="label">Aula o enlace</label>
                <input type="text" id="agendaLocation" name="agendaLocation" class="input" placeholder="Auditorio de Posgrado o https://…"
                       value="Auditorio de Posgrado - Facultad de Psicología">
            </div>
            <div id="agendaWarn"></div>
            <div class="row gap-2 row-wrap">
                <button type="submit" id="agendaProgramarSubmit" class="btn btn-primary w-full sm:w-auto">
                    <i data-lucide="calendar-check" width="15" height="15"></i><span>Programar sustentación</span>
                </button>
            </div>
        </form>
    </div>
</div>

<!-- Modal: detalle de una sustentación (acta final) -->
<div id="agendaActaModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
     role="dialog" aria-modal="true" aria-labelledby="agendaActaTitle">
    <div class="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <div id="agendaActaTitle" class="section-title"><i data-lucide="file-signature" width="17" height="17" style="color:var(--c-primary)"></i>Acta de sustentación</div>
            <button type="button" class="btn btn-outline btn-icon btn-sm" onclick="closeAgendaActa()" aria-label="Cerrar"><i data-lucide="x" width="16" height="16"></i></button>
        </div>
        <div id="agendaActaBody" class="card-body stack-sm" style="padding:1.25rem"></div>
        <div id="agendaActaFields" class="grid grid-cols-1 sm:grid-cols-2 gap-3 px-5 pb-4">
            <div class="field">
                <label for="agendaActaResult" class="label">Resultado *</label>
                <select id="agendaActaResult" class="select" required>
                    <option value="">Seleccionar resultado</option>
                    <option value="UNANIMIDAD">Aprobado por unanimidad</option>
                    <option value="MAYORIA">Aprobado por mayoría</option>
                    <option value="DESAPROBADO">Desaprobado</option>
                </select>
            </div>
            <div class="field" id="agendaActaScoreField">
                <label for="agendaActaScore" class="label">Nota (0–20) *</label>
                <input type="number" id="agendaActaScore" class="input" min="0" max="20" step="0.1" inputmode="decimal" required>
            </div>
        </div>
        <div id="agendaActaFooter" class="px-5 py-4 border-t border-slate-200 bg-slate-50 flex gap-2 row-wrap"></div>
    </div>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="agenda.js?v=<?php echo @filemtime(__DIR__ . '/agenda.js') ?: 1; ?>"></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    if (typeof initAgenda === 'function') initAgenda();
});
</script>
</body>
</html>
