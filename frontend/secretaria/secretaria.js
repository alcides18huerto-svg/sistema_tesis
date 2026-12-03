/**
 * Módulo de Secretaría — Expedientes, asignación de jurados y registro oficial.
 * -----------------------------------------------------------------------------
 * La vista se detecta por los elementos presentes en el DOM. Toda la
 * presentación delega en UI (js/ui.js): escape, toasts, badges y plumaje de fecha.
 *
 * Depende de: js/api.js, js/ui.js, js/auth.js.
 */
'use strict';

/** Estado local del listado de expedientes (búsqueda real time, filtro, paginación y orden por urgencia). */
const ExpState = {
    all: [],
    filtered: [],
    page: 1,
    pageSize: 12,
    sortKey: 'sla',
    sortDir: 'asc'
};

/** Solicitudes de tesistas indexadas por clave. */
let pendingStudentRequests = {};

/** Expedientes cargados para el formulario de asignación. */
let cachedThesesForAssign = [];

/** Asesor del expediente en edición: no puede integrar la terna. */
let currentAdvisorId = null;

function initSecretariaModule() {
    if (typeof checkSession === 'function') checkSession();

    // Vista: dashboard
    if (document.getElementById('recentThesesList')) loadSecretariaDashboard();

    // Vista: expedientes
    if (document.getElementById('expedientesList')) initExpedientesView();

    // Vista: detalle de expediente (ver)
    if (document.getElementById('verExpedienteWrap')) initVerExpedienteView();

    // Vista: asignación de jurados
    if (document.getElementById('thesisSelect') && document.getElementById('juryMember1')) {
        initAssignView();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSecretariaModule);
} else {
    initSecretariaModule();
}

/* ===================================================================== */
/* Dashboard                                                             */
/* ===================================================================== */

async function loadSecretariaDashboard() {
    const tbody = document.getElementById('recentThesesList');
    if (!tbody) return;

    loadSecretariaAlertas();

    const theses = await (window.services?.theses?.list() || api.get('/theses/'));

    if (!Array.isArray(theses)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los expedientes.', 'danger', 3);
        UI.notify('No se pudieron cargar los expedientes.', 'error');
        return;
    }

    setKpi('kpiTotalExpedientes', theses.length);
    setKpi('kpiPorAsignar', theses.filter(t => t.status === 'REGISTRADO').length);
    setKpi('kpiEvaluando', theses.filter(t => t.status === 'EN_REVISION').length);

    const pendingBadge = document.getElementById('pendingAssignCount');
    if (pendingBadge) pendingBadge.textContent = theses.filter(t => t.status === 'REGISTRADO').length;

    if (!theses.length) {
        tbody.innerHTML = rowMessage('No hay expedientes recientes.', 'muted', 3);
        return;
    }

    tbody.innerHTML = theses.slice(0, 5).map(t => {
        const code = t.expediente_code || UI.expedientCode(t.id);
        return `
        <tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">
                ${UI.escapeHTML(code)}
            </td>
            <td>
                <div class="row gap-2">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(t.author))}</div>
                    <span class="font-semibold truncate" style="color:var(--c-slate-900);max-width:14rem"
                          title="${UI.escapeAttr(t.author || '')}">
                        ${UI.escapeHTML(t.author || 'Tesista registrado')}
                    </span>
                </div>
            </td>
            <td>${UI.statusBadge(t.status)}</td>
        </tr>`;
    }).join('');

    UI.refreshIcons();
}

function setKpi(elementId, value) {
    const el = document.getElementById(elementId);
    if (el) el.textContent = value;
}

/**
 * Panel de alertas derivado de reportes que ya existen en el backend.
 * Solo lectura: no cambia estados ni niveles de acceso.
 */
async function loadSecretariaAlertas() {
    const list = document.getElementById('alertasList');
    if (!list) return;
    try {
        const reports = window.services && window.services.reports;
        const [overdue, kpis, traffic] = await Promise.all([
            reports ? reports.overdueEvaluations() : api.get('/evaluations/overdue'),
            reports ? reports.kpis() : api.get('/reports/posgrado-kpis'),
            reports ? reports.trafficLight() : api.get('/reports/traffic-light'),
        ]);

        const overdueCount = Array.isArray(overdue) ? overdue.length : 0;
        setKpi('alertOverdueEval', overdueCount);
        setKpi('alertLateJurors', (kpis && kpis.overdue_teachers_count) || 0);
        setKpi('alertOldObservations', (kpis && kpis.pending_observations_count) || 0);

        const risky = (Array.isArray(traffic) ? traffic : []).filter(t => {
            const light = t.traffic_light || {};
            return light.is_overdue || light.state === 'POR_VENCER';
        }).slice(0, 5);

        if (!risky.length) {
            list.innerHTML = '<p class="text-xs text-slate-400 text-center py-3">Sin alertas activas.</p>';
            return;
        }

        list.innerHTML = risky.map(t => {
            const light = t.traffic_light || {};
            const overdueDays = Number(light.overdue_days || 0);
            const remaining = Number(light.remaining_days || 0);
            const label = light.is_overdue
                ? `Vencido ${overdueDays} d\u00eda${overdueDays === 1 ? '' : 's'} h\u00e1bil${overdueDays === 1 ? '' : 'es'}`
                : `Por vencer en ${remaining} d\u00eda${remaining === 1 ? '' : 's'} h\u00e1bil${remaining === 1 ? '' : 'es'}`;
            const tone = light.is_overdue ? 'badge-danger' : 'badge-warning';
            return `<a href="ver-expediente.php?id=${encodeURIComponent(t.id)}" class="row gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
                <span class="badge ${tone}">${UI.escapeHTML(label)}</span>
                <span class="mono text-xs font-semibold" style="color:var(--c-primary-dark)">${UI.escapeHTML(t.title || ('Expediente ' + t.id))}</span>
                <span class="text-xs text-slate-400 truncate">${UI.escapeHTML(t.author || '')}</span>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-400 ml-auto"></i>
            </a>`;
        }).join('');
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    } catch (_) {
        setKpi('alertOverdueEval', '—');
        setKpi('alertLateJurors', '—');
        setKpi('alertOldObservations', '—');
        list.innerHTML = '<p class="text-xs text-slate-400 text-center py-3">No se pudieron cargar las alertas.</p>';
    }
}

/* ===================================================================== */
/* Expedientes                                                           */
/* ===================================================================== */

let expSearchTimer = null;

function initExpedientesView() {
    loadExpedientes();

    const search = document.getElementById('expSearch');
    const filter = document.getElementById('expStatusFilter');
    // Búsqueda en tiempo real: filtra sobre la lista paginada (ExpState).
    if (search) search.addEventListener('input', () => {
        clearTimeout(expSearchTimer);
        expSearchTimer = setTimeout(applyExpFilters, 120);
    });
    if (filter) filter.addEventListener('change', () => { ExpState.page = 1; applyExpFilters(); });
}

/**
 * Carga robusta del listado de expedientes.
 * ------------------------------------------------------------------
 * Antes se usaba Promise.race con un temporizador de 20 s que resolvía
 * `{ error: 'timeout' }` aunque la petición siguiera en curso: la respuesta
 * real se descartaba y la tabla mostraba "No se pudieron cargar…" de forma
 * intermitente. Ahora el timeout es real (AbortController de api.js) y se
 * reintenta una vez ante fallos transitorios de red/backend.
 */
async function loadExpedientes(attempt = 0) {
    const tbody = document.getElementById('expedientesList');
    if (!tbody) return;

    tbody.innerHTML = rowMessage(
        attempt ? 'Reintentando carga de expedientes…' : 'Cargando expedientes…',
        'muted', 7, true
    );

    let theses = null;
    try {
        theses = await api.get('/theses/', { timeoutMs: 60000 });
    } catch (err) {
        theses = { error: err?.message || 'Error de red' };
    }

    if (!Array.isArray(theses)) {
        const detail = theses && theses.error ? ` (${theses.error})` : '';
        const transient = !!(theses && (
            theses.isOffline || theses.code === 'timeout'
            || theses.code === 'bad_gateway' || theses.status >= 500
        ));

        if (transient && attempt === 0) return loadExpedientes(1);

        const hint = transient
            ? 'El backend no respondió. Verifique que el servidor esté activo.'
            : 'Cierre sesión y vuelva a ingresar.';
        const message = `No se pudieron cargar los expedientes${detail}. ${hint}`;
        tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:2.5rem;color:var(--c-red-600)">
            <p>${UI.escapeHTML(message)}</p>
            <button type="button" class="btn btn-outline btn-sm mt-2" onclick="loadExpedientes()">
                <i data-lucide="refresh-cw" width="14" height="14"></i><span>Reintentar</span>
            </button>
        </td></tr>`;
        UI.refreshIcons();
        UI.notify('No se pudieron cargar los expedientes.', 'error');
        return;
    }

    ExpState.all = theses;
    ExpState.page = 1;
    applyExpFilters();
}

function renderDetailSections(thesis) {
    renderSlaBanner(thesis);
    renderAsignJurado(thesis);
    renderEstadoFlujo(thesis);
}

function applyExpFilters() {
    const term   = (document.getElementById('expSearch')?.value || '').trim().toLowerCase();
    const status = (document.getElementById('expStatusFilter')?.value || '').trim().toUpperCase();

    ExpState.filtered = ExpState.all.filter(t => {
        const code = String(t.expediente_code || UI.expedientCode(t.id) || '').toLowerCase();
        const memberCodes = (t.members || []).map(m => String(m.student_code || '').toLowerCase());
        const matchesTerm = !term
            || String(t.author || '').toLowerCase().includes(term)
            || String(t.title || '').toLowerCase().includes(term)
            || code.includes(term)
            || String(t.cut_code || '').toLowerCase().includes(term)
            || String(t.student_code || '').toLowerCase().includes(term)
            || String(t.id || '').includes(term)
            || memberCodes.some(c => c.includes(term));
        // Comparación tolerante: sin espacios, guiones ni mayúsculas de más.
        const norm = s => String(s || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
        const thesisStatus = norm(t.status) || 'REGISTRADO';
        const stageStatus = norm(t.stage_status);
        const matchesStatus = !status
            || thesisStatus === status
            || stageStatus === status
            || thesisStatus.replace(/_/g, '') === status.replace(/_/g, '')
            || stageStatus.replace(/_/g, '') === status.replace(/_/g, '');
        return matchesTerm && matchesStatus;
    });

    // Orden: urgencia del semáforo de 15 días hábiles (más urgente primero).
    ExpState.filtered = sortByUrgency(ExpState.filtered);

    // Paginación: máx. 12 filas por vista.
    const total = ExpState.filtered.length;
    const pages = Math.max(1, Math.ceil(total / ExpState.pageSize));
    if (ExpState.page > pages) ExpState.page = pages;
    const start = (ExpState.page - 1) * ExpState.pageSize;
    const end = Math.min(start + ExpState.pageSize, total);
    renderExpedientes(ExpState.filtered.slice(start, end));
    renderPagination(total, pages);
}

function pageButtonsHtml(total, pages) {
    if (pages <= 1) return [];
    const cur = ExpState.page;
    const include = new Set();
    [1, 2, pages - 1, pages, cur - 1, cur, cur + 1].forEach(p => {
        if (p >= 1 && p <= pages) include.add(p);
    });
    const sorted = Array.from(include).sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < sorted.length; i++) {
        if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('...');
        out.push(sorted[i]);
    }
    return out;
}

function renderPagination(total, pages) {
    const bar = document.getElementById('expedientePagination');
    if (!bar) return;
    const start = total === 0 ? 0 : (ExpState.page - 1) * ExpState.pageSize + 1;
    const end = total === 0 ? 0 : Math.min(ExpState.page * ExpState.pageSize, total);
    const infoText = `Mostrando ${start}–${end} de ${total} · ${pages} página${pages === 1 ? '' : 's'}`;
    const btns = pageButtonsHtml(total, pages);
    const hasPrev = ExpState.page > 1;
    const hasNext = ExpState.page < pages;

    bar.innerHTML = `
        <div class="pagination">
            <span class="page-info">${UI.escapeHTML(infoText)}</span>
            <div class="pagination-list">
                <button type="button" class="page-btn" onclick="expGoToPage(${ExpState.page - 1})" ${hasPrev ? '' : 'disabled'}>
                    <i data-lucide="chevron-left" class="w-4 h-4"></i>
                </button>
                ${btns.map(b => typeof b === 'number'
                    ? `<button type="button" class="page-btn ${b === ExpState.page ? 'is-active' : ''}"
                             onclick="expGoToPage(${b})" ${b === ExpState.page ? 'aria-current="page"' : ''}>
                            ${b}
                       </button>`
                    : '<span class="page-ellipsis">…</span>'
                ).join('')}
                <button type="button" class="page-btn" onclick="expGoToPage(${ExpState.page + 1})" ${hasNext ? '' : 'disabled'}>
                    <i data-lucide="chevron-right" class="w-4 h-4"></i>
                </button>
            </div>
        </div>`;
    UI.refreshIcons();
}

function expGoToPage(page) {
    const n = Math.max(1, Math.floor(Number(page)) || 1);
    ExpState.page = n;
    applyExpFilters();
}

/** Semáforo de 15 días hábiles restantes. */
function computeUrgency(t) {
    const isClosed = ['APROBADO', 'RECHAZADO', 'SUSTENTADO'].includes(t.status);
    if (isClosed) return { tone: 'success', days: 0, label: 'Revisado' };
    const info = businessDaysInfo(t);
    return { tone: info.tone, days: info.remaining, label: info.label };
}

function rankUrgency(u) {
    return u.tone === 'danger' ? 2 : (u.tone === 'warning' ? 1 : 0);
}

function sortByUrgency(list) {
    // Urgencia: más urgente (rango alto) primero.
    return list.slice().sort((a, b) => {
        const ra = rankUrgency(computeUrgency(a));
        const rb = rankUrgency(computeUrgency(b));
        if (ra !== rb) return rb - ra;
        return (computeUrgency(a).days - computeUrgency(b).days);
    });
}

function slaCellHtml(t) {
    const u = computeUrgency(t);
    return `<td class="sla-cell" title="${UI.escapeAttr(u.label || 'Sin plazo')}">
        <span class="badge badge-${u.tone}">${UI.escapeHTML(u.label || 'Sin plazo')}</span>
    </td>`;
}

function expSortSla() {
    ExpState.sortKey = 'sla';
    ExpState.sortDir = ExpState.sortDir === 'asc' ? 'desc' : 'asc';
    ExpState.page = 1;
    const arrow = document.getElementById('slaSortArrow');
    if (arrow) arrow.textContent = ExpState.sortDir === 'asc' ? '▲' : '▼';
    applyExpFilters();
}
window.expSortSla = expSortSla;
window.expGoToPage = expGoToPage;

/** Semáforo de 15 días hábiles con días transcurridos y restantes. */
function businessDaysInfo(thesis) {
    const light = (thesis && thesis.traffic_light) || {};
    const total = 15;
    const remaining = Number(light.remaining_days || 0);
    const overdue = Number(light.overdue_days || 0);
    const isOverdue = !!light.is_overdue || light.state === 'VENCIDO';
    const elapsed = isOverdue ? total + overdue : Math.max(0, total - remaining);
    let badge = 'badge-success', tone = 'success';
    if (isOverdue) { badge = 'badge-danger'; tone = 'danger'; }
    else if (remaining <= 5) { badge = 'badge-warning'; tone = 'warning'; }
    return {
        badge, tone, elapsed, remaining,
        label: isOverdue
            ? `${elapsed}/15 días · vencido`
            : `${elapsed}/15 días · quedan ${remaining}`,
        progress: Math.min(100, Math.round((elapsed / total) * 100)),
    };
}

function renderExpedientes(list) {
    const tbody = document.getElementById('expedientesList');
    const counter = document.getElementById('expedientesCount');
    if (!tbody) return;

    if (counter) counter.textContent = list.length;

    if (!list.length) {
        const filterLabel = document.getElementById('expStatusFilter')?.selectedOptions?.[0]?.textContent?.trim() || '';
        const hasFilters = !!(document.getElementById('expSearch')?.value || '').trim()
            || !!(document.getElementById('expStatusFilter')?.value);
        tbody.innerHTML = rowMessage(
            ExpState.all.length
                ? `No hay expedientes con estado "${filterLabel}"${hasFilters ? ' para la búsqueda aplicada' : ''}.`
                : 'No hay expedientes registrados.',
            'muted', 6
        );
        return;
    }

    const STAGE_LABELS = {
        PROYECTO: 'Etapa 1 · Proyecto',
        BORRADOR: 'Etapa 2 · Borrador',
        SUSTENTACION: 'Etapa 3 · Sustentación',
    };
    tbody.innerHTML = list.map(t => {
        const isUnassigned = t.status === 'REGISTRADO'
            && t.current_stage === 'PROYECTO'
            && !(Array.isArray(t.jury_teacher_ids) && t.jury_teacher_ids.length);
        const isClosed = ['APROBADO', 'RECHAZADO', 'SUSTENTADO'].includes(t.status);
        const stageName = STAGE_LABELS[t.current_stage] || `Etapa ${t.stage || 1}`;
        const needsFormal = t.current_stage === 'PROYECTO'
            && t.status === 'REGISTRADO'
            && (t.formal_review_status || 'PENDIENTE') === 'PENDIENTE';
        const isSustentacion = t.current_stage === 'SUSTENTACION';
        const stageStatus = String(t.stage_status || '').trim().toUpperCase();
        const shownStatus = stageStatus || t.status;

        return `
        <tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">
                ${UI.escapeHTML(t.expediente_code || UI.expedientCode(t.id))}
            </td>
            <td>
                <div class="row gap-2">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(t.author))}</div>
                    <span class="font-semibold truncate" style="color:var(--c-slate-900)">
                        ${UI.escapeHTML(t.author || 'Tesista registrado')}
                    </span>
                </div>
            </td>
            <td><span class="badge badge-neutral">${UI.escapeHTML(stageName)}</span></td>
            <td>${shownStatus === 'EN_REVISION'
                ? `<button type="button" class="badge badge-primary" style="cursor:pointer" onclick="openExpedienteJurados('${encodeURIComponent(t.id)}')" title="Ver jurados asignados">En revisi&oacute;n</button>`
                : UI.statusBadge(shownStatus)}</td>
            ${slaCellHtml(t)}
            <td class="col-actions">
                <div class="row gap-2 row-wrap">
                    ${needsFormal
                        ? `<button type="button" class="btn btn-outline btn-sm" onclick="openSecAction('formal','${encodeURIComponent(t.id)}')" title="Aprobar o devolver requisitos formales">
                               <i data-lucide="clipboard-check" width="14" height="14"></i><span>Requisitos</span>
                           </button>` : ''}
                    ${isUnassigned
                        ? `<a href="asignacion-jurado.php?id=${encodeURIComponent(t.id)}" class="btn btn-primary btn-sm">
                               <i data-lucide="scale" width="14" height="14"></i><span>Asignar</span>
                           </a>`
                        : ''}
                    ${isSustentacion && !isClosed
                        ? `<a href="agenda.php?id=${encodeURIComponent(t.id)}" class="btn btn-primary btn-sm" title="Programar sustentación y cerrar expediente">
                               <i data-lucide="calendar-check" width="14" height="14"></i><span>Sustentación</span>
                           </a>` : ''}
                    <a href="ver-expediente.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm">
                        <i data-lucide="eye" width="14" height="14"></i><span>Ver</span>
                    </a>
                </div>
            </td>
        </tr>`;
    }).join('');

    UI.refreshIcons();
}

/* ===================================================================== */
/* Detalle: Seguimiento y jurados asignados                               */
/* ===================================================================== */

/** Semáforo de 15 días hábiles en la cabecera del expediente (validación). */
function renderSlaBanner(thesis) {
    const banner = document.getElementById('verExpSlaBanner');
    if (!banner || !thesis) {
        if (banner) banner.hidden = true;
        return;
    }
    const info = businessDaysInfo(thesis);
    banner.hidden = false;
    banner.className = `ver-exp-sla sla-${info.tone}`;
    banner.innerHTML = `
        <div class="row-between">
            <span class="badge badge-${info.tone}"><span class="status-dot"></span>${UI.escapeHTML(info.label)}</span>
        </div>
        <div class="progress is-${info.tone}" style="height:.375rem"><span style="width:${info.progress}%"></span></div>
        <p class="text-muted" style="font-size:.6875rem">
            ${thesis.traffic_light && thesis.traffic_light.state ? `Estado del plazo: ${UI.escapeHTML(thesis.traffic_light.state)}` : ''}
            ${thesis.due_date ? ` · Vencimiento: ${UI.escapeHTML(thesis.due_date)}` : ''}
        </p>`;
    UI.refreshIcons();
}

/* --- Jurados asignados: principales y accesitarios. --- */

function renderAsignJurado(thesis) {
    const root = document.getElementById('expDetTab2');
    if (!root) return;
    const juries = Array.isArray(thesis.juries) ? thesis.juries : [];
    const principalRoles = ['PRESIDENTE', 'SECRETARIO', 'VOCAL'];
    const titulares = juries.filter(j =>
        j.is_active
        && principalRoles.includes(String(j.effective_role || j.substituted_role || j.role || '').toUpperCase())
    ).length;
    const accesitarios = juries.filter(j => String(j.role || '').toUpperCase() === 'ACCESITARIO').length;
    const accesitariosEnReserva = juries.filter(j =>
        String(j.role || '').toUpperCase() === 'ACCESITARIO'
        && String(j.status || '').toUpperCase() === 'EN_RESERVA'
    ).length;
    const summary = `
        <span class="badge badge-primary">${titulares}/3 titulares operativos</span>
        <span class="badge badge-neutral">${accesitarios}/2 accesitarios</span>
        <span class="badge badge-warning">${accesitariosEnReserva} en reserva</span>`;

    root.innerHTML = `
        <div class="flex flex-wrap items-center gap-3">
            <div class="min-w-0">
                <h3 class="section-title">Jurados asignados</h3>
                <div class="flex flex-wrap items-center gap-1.5 mt-2">${summary}</div>
            </div>
        </div>
        <div id="expDetJuriesList" class="mt-3">${buildJuradosAsignadosMarkup(juries, thesis.id)}</div>`;
    UI.refreshIcons();
}

/* --- Estado del flujo (tab 3) --- */

function renderEstadoFlujo(thesis) {
    const root = document.getElementById('expDetFlowStatus');
    if (!root) return;
    const stageLabels = {
        1: 'Etapa 1 · Proyecto',
        2: 'Etapa 2 · Borrador',
        3: 'Etapa 3 · Sustentación'
    };
    const events = Array.isArray(thesis.events) ? thesis.events : [];
    const lastEvent = events[0];
    root.innerHTML = `
        <section class="flow-status">
            <div class="flow-status-row">
                <span class="flow-label">Etapa actual</span>
                <strong class="flow-value">${UI.escapeHTML(stageLabels[thesis.stage] || thesis.stage_name || `Etapa ${thesis.stage || 1}`)}</strong>
            </div>
            <div class="flow-status-row">
                <span class="flow-label">Fecha de registro</span>
                <strong>${UI.escapeHTML(thesis.submission_date ? UI.formatDateTime(thesis.submission_date) : '—')}</strong>
            </div>
            ${lastEvent ? `<div class="flow-status-row"><span class="flow-label">Último movimiento</span><strong class="text-muted">${UI.escapeHTML(lastEvent.description)}</strong></div>` : ''}
            <div id="expDetFlowStages" class="mt-3 space-y-1"></div>
        </section>`;

    root.onclick = async (event) => {
        const button = event.target.closest('button[data-flow-validate]');
        if (!button) return;
        UI.setLoading(button, true, 'Procesando…');
        try {
            const res = await api.post(`/stages/thesis/${thesis.id}/stages/${button.dataset.flowValidate}/secretaria-validate`, {});
            UI.notify(res?.message || 'Etapa actualizada', 'success');
            await loadVerExpediente();
        } catch (err) {
            UI.setLoading(button, false);
            UI.notify(err.message || 'No se pudo validar la etapa', 'error');
        }
    };

    api.get(`/stages/thesis/${thesis.id}/flow`).then(flow => {
        const box = document.getElementById('expDetFlowStages');
        if (!box) return;
        const stages = Array.isArray(flow?.stages) ? flow.stages : [];
        box.innerHTML = stages.map(stage => {
            const status = String(stage.status || '').toLowerCase();
            const code = String(stage.code || '').toUpperCase();
            const thesisStatus = String(thesis.status || '').toUpperCase();
            const activePrincipals = (Array.isArray(thesis.juries) ? thesis.juries : [])
                .filter(j => j.is_active
                    && ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].includes(
                        String(j.effective_role || j.role || '').toUpperCase()
                    ));
            const allJurorsApproved = activePrincipals.length === 3
                && activePrincipals.every(j =>
                    String(j.evaluation_status || '').toUpperCase() === 'APROBADO'
                );
            const canDerive = status === 'observado_secretaria';
            const canAuthorizeCorrection = status === 'pendiente_secretaria'
                && code === 'PROYECTO'
                && thesisStatus === 'OBSERVADO'
                && activePrincipals.length === 3;
            const canGiveApproval = status === 'en_revision' && allJurorsApproved;
            const actionable = canDerive || canAuthorizeCorrection || canGiveApproval;
            const label = canDerive
                ? 'Derivar a subsanación'
                : canAuthorizeCorrection ? 'Habilitar revisión del Proyecto'
                : canGiveApproval ? 'Dar visto bueno' : '';
            return `<div class="flow-status-row">
                <span class="flow-label">${UI.escapeHTML(stage.name || stage.code || 'Etapa')}</span>
                <span class="row gap-2">
                    <span class="badge ${status === 'completado' ? 'badge-success' : status.startsWith('observado') ? 'badge-danger' : 'badge-warning'}">${UI.escapeHTML(stage.status || '—')}</span>
                    ${actionable ? `<button type="button" class="btn btn-outline btn-sm" data-flow-validate="${stage.id}">${label}</button>` : ''}
                </span>
            </div>`;
        }).join('');
        UI.refreshIcons();
    }).catch(() => {});
    UI.refreshIcons();
}

/* ===================================================================== */
/* Ver expediente (detalle completo)                                     */
/* ===================================================================== */

function initVerExpedienteView() {
    loadVerExpediente();
}

async function loadVerExpediente() {
    const infoBox = document.getElementById('expedienteInfoBox');
    const documentosBox = document.getElementById('documentosBox');
    if (!infoBox) return;

    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
        infoBox.innerHTML = `
            <div class="alert alert-danger">
                <i data-lucide="alert-circle" width="16" height="16"></i>
                <p>No se especific? un expediente. Vuelva al listado e intente de nuevo.</p>
            </div>`;
        UI.refreshIcons();
        return;
    }

    const thesis = await (window.services?.theses?.get(id) || api.get(`/theses/${id}`));

    if (!thesis || thesis.error || !thesis.title) {
        infoBox.innerHTML = `
            <div class="alert alert-danger">
                <i data-lucide="alert-circle" width="16" height="16"></i>
                <p>No se pudo cargar la informaci?n del expediente.</p>
            </div>`;
        if (documentosBox) documentosBox.innerHTML = '';
        UI.refreshIcons();
        return;
    }

    renderDetailSections(thesis);
    renderVerExpedienteInfo(thesis);
    renderVerExpedienteDocumentos(thesis);
    UI.refreshIcons();
}

function renderVerExpedienteInfo(thesis) {
    const titleEl = document.getElementById('verExpTitle');
    const infoBox = document.getElementById('expedienteInfoBox');
    if (!infoBox) return;

    const code = thesis.expediente_code || UI.expedientCode(thesis.id);
    if (titleEl) titleEl.textContent = code;

    const dl = UI.reviewDeadline(thesis);
    const isClosed = thesis.status === 'APROBADO' || thesis.status === 'RECHAZADO';
    const juryCount = Array.isArray(thesis.juries) ? thesis.juries.length : 0;

    infoBox.innerHTML = `
        <div class="stack-xs" style="width:100%">
            <p class="font-bold" style="color:var(--c-slate-900);font-size:1rem">
                ${UI.escapeHTML(thesis.title || 'Sin título registrado')}
            </p>
            <div class="row-between"><span class="text-muted">Expediente</span>
                <strong class="mono" style="color:var(--c-primary-dark)">${UI.escapeHTML(code)}</strong></div>
            <div class="row-between"><span class="text-muted">Tesista</span>
                <strong>${UI.escapeHTML(thesis.author || 'No disponible')}</strong></div>
            <div class="row-between"><span class="text-muted">Código de tesista</span>
                <strong>${UI.escapeHTML(thesis.student_code || 'No disponible')}</strong></div>
            <div class="row-between"><span class="text-muted">Asesor del expediente</span>
                <strong>${UI.escapeHTML(thesis.advisor_name || 'No asignado')}</strong></div>
            <div class="row-between"><span class="text-muted">Fecha de registro</span>
                <strong>${UI.escapeHTML(UI.formatDateTime(thesis.submission_date))}</strong></div>
            <div class="row-between"><span class="text-muted">Estado</span>
                ${UI.statusBadge(thesis.status)}</div>
        </div>

        ${dl ? `
        <div class="deadline-cell" style="margin-top:.5rem">
            <span class="badge ${dl.badge}">
                <span class="status-dot"></span> ${UI.escapeHTML(dl.label)}
            </span>
            <div class="progress is-${dl.tone}"><span style="width:${dl.progress}%"></span></div>
        </div>` : isClosed ? `
        <div class="deadline-cell" style="margin-top:.5rem">
            <span class="badge badge-success">
                <i data-lucide="check-circle-2" width="13" height="13"></i> Revisado · Plazo de evaluación concluido
            </span>
        </div>` : ''}

        ${juryCount === 0 ? `
        <div class="alert alert-warning" style="margin-top:.5rem">
            <i data-lucide="alert-triangle" width="16" height="16"></i>
            <div class="stack-xs" style="width:100%">
                <p><strong>Sin jurados asignados.</strong> Este expediente aún no tiene jurado evaluador.</p>
                <a href="asignacion-jurado.php?id=${encodeURIComponent(thesis.id)}" class="btn btn-primary btn-sm" style="align-self:flex-start">
                    <i data-lucide="scale" width="14" height="14"></i><span>Asignar jurados ahora</span>
                </a>
            </div>
        </div>` : ''}`;
}

function buildJuradosAsignadosMarkup(juries, thesisId) {
    // Primero los tres principales y luego sus accesitarios de reserva.
    const ROLE_ORDER = { PRESIDENTE: 1, SECRETARIO: 2, VOCAL: 3, ACCESITARIO: 4, AUXILIAR: 5, AUDITOR: 6, ASESOR: 7, JURADO: 8 };
    const roleLabels = {
        'PRESIDENTE': 'Presidente',
        'SECRETARIO': 'Secretario',
        'VOCAL': 'Vocal',
        'AUXILIAR': 'Rol legado: auxiliar',
        'AUDITOR': 'Rol legado: auditor',
        'ASESOR': 'Asesor',
        'VOCAL_SUPLENTE': 'Accesitario vocal',
        'JURADO': 'Jurado'
    };
    const sorted = (Array.isArray(juries) ? juries : []).slice().sort((a, b) => {
        const roleA = String(a.role || '').toUpperCase();
        const roleB = String(b.role || '').toUpperCase();
        const orderA = (ROLE_ORDER[roleA] || 99) * 10 + (roleA === 'ACCESITARIO' ? Number(a.reserve_slot || 9) : 0);
        const orderB = (ROLE_ORDER[roleB] || 99) * 10 + (roleB === 'ACCESITARIO' ? Number(b.reserve_slot || 9) : 0);
        return orderA - orderB;
    });
    const evalBadge = (status) => {
        const map = {
            'PENDIENTE': 'badge-warning',
            'EN_CURSO': 'badge-primary',
            'OBSERVADO': 'badge-warning',
            'APROBADO': 'badge-success',
            'RECHAZADO': 'badge-danger'
        };
        const cls = map[status] || 'badge-neutral';
        return `<span class="badge ${cls}">${UI.escapeHTML((status || 'PENDIENTE').replace(/_/g, ' '))}</span>`;
    };
    if (!sorted.length) {
        return `<p class="text-muted text-center" style="padding:2rem;font-size:.8125rem">Aún no se han asignado jurados a este expediente.</p>`;
    }
    const reserves = sorted.filter(j =>
        String(j.role || '').toUpperCase() === 'ACCESITARIO'
        && String(j.status || '').toUpperCase() === 'EN_RESERVA');
    return `
        <div class="stack-xs" style="width:100%">
            ${sorted.map(j => {
                const role = String(j.role || '').toUpperCase();
                const isPrincipal = ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].includes(role);
                const isReserve = role === 'ACCESITARIO';
                const reserveLabel = isReserve
                    ? `Accesitario ${Number(j.reserve_slot) || 'sin posición'}`
                    : (roleLabels[role] || j.role || 'Jurado');
                const roleLabel = isReserve && j.substituted_role
                    ? `${reserveLabel} · activo como ${String(j.substituted_role).toLowerCase()}`
                    : reserveLabel;
                const assignmentBadge = `<span class="badge ${isPrincipal ? 'badge-primary' : 'badge-neutral'} shrink-0" style="font-size:9px">${
                    isPrincipal ? 'TITULAR' : (j.is_active ? 'ACCESITARIO ACTIVO' : 'EN RESERVA')
                }</span>`;
                return `
            <div class="list-item">
                <div class="row gap-2 min-w-0">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(j.teacher_name))}</div>
                    <div class="min-w-0">
                        <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                            ${UI.escapeHTML(j.teacher_name || 'Jurado no disponible')}
                        </p>
                        <span class="text-muted" style="font-size:.6875rem">
                            ${UI.escapeHTML(roleLabel)}
                        </span>
                    </div>
                    ${assignmentBadge}
                </div>
                <div class="row gap-2 shrink-0">
                    ${evalBadge(j.evaluation_status)}
                </div>
            </div>
            ${j.can_activate_accesitario && reserves.length ? `
            <div class="row gap-1.5 row-wrap" style="padding:0 .75rem .75rem">
                <select class="select" style="width:auto;max-width:14rem;font-size:.6875rem"
                        data-reserve-for="${j.jury_id || j.id}">
                    ${reserves.map(r => `<option value="${r.jury_id || r.id}">Accesitario ${Number(r.reserve_slot) || '?'} · ${UI.escapeHTML(r.teacher_name || 'Sin nombre')}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-primary btn-sm"
                        data-activate-accesitario="${j.jury_id || j.id}" data-thesis="${thesisId || ''}">
                    <i data-lucide="user-check" width="13" height="13"></i><span>Dar permiso al accesitario</span>
                </button>
            </div>` : ''}
            ${String(j.status || '').toUpperCase() === 'RECHAZADO' ? `
            <div class="row gap-1.5" style="padding:0 .75rem .75rem">
                <button type="button" class="btn btn-outline btn-sm"
                        data-reassign-jury="${j.jury_id || j.id}" data-thesis="${thesisId || ''}">
                    <i data-lucide="replace" width="13" height="13"></i><span>Reasignar jurado</span>
                </button>
            </div>` : ''}`;
            }).join('')}
        </div>`;
}


window.openExpedienteJurados = async function (thesisId) {
    const modal = document.getElementById('expJuradosModal');
    const body = document.getElementById('expJuradosModalBody');
    const count = document.getElementById('expJuradosModalCount');
    if (!modal || !body) return;

    if (count) count.textContent = '0';
    body.innerHTML = '<p class="text-muted text-center" style="padding:1rem"><span class="spinner"></span> Cargando jurados?</p>';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    if (window.UI && UI.refreshIcons) UI.refreshIcons();

    const thesis = await api.get(`/theses/${encodeURIComponent(thesisId)}`);
    if (!thesis || thesis.error) {
        body.innerHTML = `<div class="alert alert-danger"><i data-lucide="alert-circle" width="16" height="16"></i><p>${UI.escapeHTML(thesis?.error || 'No se pudo cargar la informaci?n de jurados.')}</p></div>`;
        if (window.UI && UI.refreshIcons) UI.refreshIcons();
        return;
    }

    const juries = Array.isArray(thesis.juries) ? thesis.juries : [];
    if (count) count.textContent = juries.length;
    body.innerHTML = buildJuradosAsignadosMarkup(juries, thesisId);
    if (window.UI && UI.refreshIcons) UI.refreshIcons();
};

window.closeExpedienteJuradosModal = function () {
    const modal = document.getElementById('expJuradosModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
};

function renderVerExpedienteDocumentos(thesis) {
    const documentosBox = document.getElementById('documentosBox');
    const countBadge = document.getElementById('documentosCount');
    if (!documentosBox) return;

    const docs = Array.isArray(thesis.documents) ? thesis.documents : [];
    if (countBadge) countBadge.textContent = docs.length;

    if (!docs.length) {
        documentosBox.innerHTML = `
            <p class="text-muted text-center" style="padding:1.5rem;font-size:.8125rem">
                Este expediente aún no tiene documentos cargados.
            </p>`;
        return;
    }

    const typeLabels = {
        'PDF_TESIS': 'Tesis (PDF)',
        'WORD_TESIS': 'Tesis (Word)',
        'CARPETA_ADJUNTOS': 'Carpeta de adjuntos',
        'INFORME_SIMILITUD': 'Informe de similitud',
        'CARTA_APROBACION': 'Carta de aprobación',
        'INFORME_JURADO': 'Informe firmado del jurado',
        'FUT': 'FUT completado y firmado',
        'PROYECTO': 'Proyecto de tesis',
        'PROYECTO_CORREGIDO': 'Proyecto corregido',
        'BORRADOR': 'Borrador de tesis',
        'BORRADOR_CORREGIDO': 'Borrador corregido',
        'CONFORMIDAD_ASESOR': 'Conformidad del asesor',
        'BOLETA_PAGO': 'Comprobante de pago',
        'MATRIZ_LEVANTAMIENTO': 'Levantamiento de observaciones',
        'SOLICITUD_SUSTENTACION': 'Solicitud de sustentación',
        'RECIBO_SUSTENTACION': 'Recibo de sustentación',
        'TESIS_FINAL': 'Tesis final',
        'DIAPOSITIVAS': 'Diapositivas'
    };

    const stages = [
        { code: 'PROYECTO', label: 'Etapa 1 · Proyecto de Tesis' },
        { code: 'BORRADOR', label: 'Etapa 2 · Borrador de Tesis' },
        { code: 'SUSTENTACION', label: 'Etapa 3 · Sustentación' }
    ];
    if (docs.some(d => !stages.some(s => s.code === d.stage_code))) {
        stages.push({ code: null, label: 'Sin etapa registrada (archivos anteriores)' });
    }
    documentosBox.innerHTML = stages.map(stage => {
        const stageDocs = docs.filter(d => stage.code
            ? d.stage_code === stage.code
            : !stages.some(s => s.code && s.code === d.stage_code));
        stageDocs.sort((a, b) => String(b.uploaded_at || '').localeCompare(String(a.uploaded_at || '')));
        return `
        <section class="card card-pad" style="margin-bottom:1rem" data-document-stage="${stage.code || 'SIN_ETAPA'}">
            <h3 class="text-sm font-bold" style="margin-bottom:.75rem">
                ${UI.escapeHTML(stage.label)} <span class="badge badge-neutral">${stageDocs.length} archivo${stageDocs.length === 1 ? '' : 's'}</span>
            </h3>
            ${!stageDocs.length ? '<p class="text-muted text-xs">El tesista aún no ha subido archivos para esta etapa.</p>' : ''}
        <div class="stack-xs" style="width:100%">
            ${stageDocs.map(d => `
            <div class="list-item" style="display:flex;flex-wrap:wrap;align-items:center;gap:.75rem">
                <div class="row gap-2 min-w-0">
                    <i data-lucide="${d.is_folder ? 'folder' : 'file-text'}" width="16" height="16"
                       style="color:var(--c-slate-400);shrink:0"></i>
                    <div class="min-w-0">
                        <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)"
                           title="${UI.escapeAttr(d.file_name || '')}">
                            ${UI.escapeHTML(d.file_name || 'Documento sin nombre')}
                        </p>
                        <span class="text-muted" style="font-size:.6875rem">
                            ${UI.escapeHTML(typeLabels[d.type] || d.type || 'Documento')}
                            ${d.extension ? ' · ' + UI.escapeHTML(d.extension.toUpperCase()) : ''}
                        </span>
                    </div>
                </div>
                <div class="row gap-2 shrink-0">
                    <span class="text-muted" style="font-size:.6875rem">
                        ${UI.escapeHTML(UI.formatDateTime(d.uploaded_at))}
                    </span>
                    <button type="button" class="btn btn-outline btn-sm" data-doc-view="${d.id}"
                            title="Ver el documento">
                        <i data-lucide="eye" width="13" height="13"></i><span>Ver</span>
                    </button>
                    <button type="button" class="btn btn-primary btn-sm" data-doc-download="${d.id}"
                            title="Descargar el documento">
                        <i data-lucide="download" width="13" height="13"></i><span>Descargar</span>
                    </button>
                </div>
            </div>`).join('')}
        </div>
        </section>`;
    }).join('');

    // Ver abre el PDF en una pestaña nueva; descargar fuerza la descarga.
    documentosBox.querySelectorAll('[data-doc-view]').forEach((btn) => {
        btn.addEventListener('click', () => openThesisDocument(btn.dataset.docView, false));
    });
    documentosBox.querySelectorAll('[data-doc-download]').forEach((btn) => {
        btn.addEventListener('click', () => openThesisDocument(btn.dataset.docDownload, true));
    });

    UI.refreshIcons();
}

/* ===================================================================== */
/* Asignación de jurados                                                 */
/* ===================================================================== */

// La Secretaría selecciona de forma manual los cinco cargos. Las categorías
// docentes solo se muestran como referencia, nunca asignan un rol por sí solas.
const JURY_MEMBER_SELECT_IDS = [
    'juryMember1', 'juryMember2', 'juryMember3', 'juryMember4', 'juryMember5'
];
const JURY_ROLE_SELECT_IDS = [
    'juryRole1', 'juryRole2', 'juryRole3', 'juryRole4', 'juryRole5'
];
const REQUIRED_JURY_ROLES = [
    'PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO_1', 'ACCESITARIO_2'
];

/** Resumen del directorio disponible, sin imponer cargos por categoría. */
function renderSpecialistCounts(teachers) {
    const root = document.getElementById('specialistCounts');
    if (!root) return;

    const rows = Array.isArray(teachers) ? teachers : [];
    const categories = { PRINCIPAL: 0, AUXILIAR: 0, AUDITOR: 0 };
    rows.forEach((teacher) => {
        const category = String(teacher.category || 'AUXILIAR').toUpperCase();
        if (category in categories) categories[category] += 1;
    });

    root.innerHTML = `
        <span class="badge ${rows.length >= 5 ? 'badge-success' : 'badge-danger'}"
              title="Se requieren cinco personas distintas para la terna">
            <i data-lucide="${rows.length >= 5 ? 'check-circle-2' : 'alert-circle'}" class="w-3 h-3"></i>
            ${rows.length} jurados activos
        </span>
        <span class="badge badge-neutral" title="Categorías informativas del directorio">
            P ${categories.PRINCIPAL} · A ${categories.AUXILIAR} · Au ${categories.AUDITOR}
        </span>`;
    if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
}

/** Evita duplicar cargos, pero deja el cargo actual disponible para su fila. */
function syncJuryRoleOptions() {
    const selected = JURY_ROLE_SELECT_IDS
        .map((id) => document.getElementById(id))
        .filter(Boolean)
        .map((select) => select.value)
        .filter(Boolean);

    JURY_ROLE_SELECT_IDS.forEach((id) => {
        const select = document.getElementById(id);
        if (!select) return;
        const mine = select.value;
        Array.from(select.options).forEach((option) => {
            if (!option.value) return;
            option.disabled = option.value !== mine && selected.includes(option.value);
        });
    });
}

function syncJuryAssignmentOptions() {
    syncTeacherOptions(JURY_MEMBER_SELECT_IDS);
    syncJuryRoleOptions();
}

function initAssignView() {
    const thesisSelect = document.getElementById('thesisSelect');

    loadAsignacionJurado();

    thesisSelect.addEventListener('change', (e) => showThesisDetails(e.target.value));

    const button = document.getElementById('assignJuryBtn');
    if (button) button.addEventListener('click', assignJury);

    document.getElementById('suggestCommitteeBtn')?.addEventListener('click', suggestCommittee);

    // Evita duplicar personas o cargos dentro de la misma terna.
    JURY_MEMBER_SELECT_IDS.forEach((id) => {
        const select = document.getElementById(id);
        if (!select) return;
        select.addEventListener('change', syncJuryAssignmentOptions);
    });
    JURY_ROLE_SELECT_IDS.forEach((id) => {
        const select = document.getElementById(id);
        if (!select) return;
        select.addEventListener('change', syncJuryRoleOptions);
    });
}

async function loadAsignacionJurado() {
    const [theses, teachers] = await Promise.all([
        (window.services?.theses?.list() || api.get('/theses/')),
        (window.services?.users?.teachers() || api.get('/users/teachers'))
    ]);

    if (!Array.isArray(theses) || !Array.isArray(teachers)) {
        const message = 'No se pudieron cargar los datos requeridos.';
        ['thesisSelect', ...JURY_MEMBER_SELECT_IDS].forEach((id) => {
            const select = document.getElementById(id);
            if (select) select.innerHTML = `<option value="">${message}</option>`;
        });
        UI.notify(message, 'error');
        return;
    }

    cachedThesesForAssign = theses.filter(t => t.status === 'REGISTRADO');

    const thesisSelect = document.getElementById('thesisSelect');
    thesisSelect.innerHTML = '<option value="">— Seleccione un expediente —</option>' +
        cachedThesesForAssign.map(t =>
            `<option value="${t.id}">
                ${UI.escapeHTML(UI.expedienteCode(t))} · ${UI.escapeHTML(t.author)}
                — ${UI.escapeHTML((t.title || '').substring(0, 45))}…
             </option>`
        ).join('');

    if (!cachedThesesForAssign.length) {
        thesisSelect.innerHTML = '<option value="">No hay expedientes pendientes de asignación</option>';
    }

    const optionFor = (t) => `<option value="${t.id}">${UI.escapeHTML(t.name)} · ${UI.escapeHTML(t.teacher_code || t.category || 'JURADO')}</option>`;
    const teacherOptions = '<option value="">— Seleccione jurado —</option>' + teachers.map(optionFor).join('');

    JURY_MEMBER_SELECT_IDS.forEach((id) => {
        const select = document.getElementById(id);
        if (select) select.innerHTML = teacherOptions;
    });

    renderSpecialistCounts(teachers);

    // Selección previa desde la URL (?id=)
    const urlId = new URLSearchParams(window.location.search).get('id');
    if (urlId && cachedThesesForAssign.some(t => String(t.id) === String(urlId))) {
        thesisSelect.value = urlId;
        showThesisDetails(urlId);
    }
}

/** Evita seleccionar el mismo jurado en más de un rol. */
function syncTeacherOptions(selectIds) {
    const chosen = selectIds
        .map(id => document.getElementById(id))
        .filter(Boolean)
        .map(select => select.value)
        .filter(Boolean);

    selectIds.forEach((id) => {
        const select = document.getElementById(id);
        if (!select) return;
        const mine = select.value;
        const advisor = currentAdvisorId ? String(currentAdvisorId) : null;
        Array.from(select.options).forEach((option) => {
            if (!option.value) return;
            const repetido = option.value !== mine && chosen.includes(option.value);
            const esAsesor = advisor && option.value === advisor && option.value !== mine;
            option.disabled = repetido || !!esAsesor;
        });
    });
}

/**
 * Sugiere cinco docentes (GET /juries/committee-suggestion). Nunca asigna
 * cargos: Secretaría debe seleccionar manualmente los cinco roles.
 */
async function suggestCommittee() {
    const button = document.getElementById('suggestCommitteeBtn');
    const info = document.getElementById('committeeSuggestionInfo');

    UI.setLoading(button, true, 'Proponiendo…');
    const suggestion = await (window.services?.juries?.suggestion() || api.get('/juries/committee-suggestion'));
    UI.setLoading(button, false);

    if (!suggestion || suggestion.error) {
        UI.notify(`No se pudo generar la propuesta: ${(suggestion && suggestion.error) || 'error desconocido'}`, 'error');
        return;
    }

    const candidates = Array.isArray(suggestion.members)
        ? suggestion.members
        : [...(suggestion.main || []), ...(suggestion.extras || [])];
    JURY_MEMBER_SELECT_IDS.forEach((selectId, index) => {
        const select = document.getElementById(selectId);
        if (select) select.value = candidates[index] ? String(candidates[index].teacher_id) : '';
    });

    syncJuryAssignmentOptions();

    if (info) {
        const warnings = Array.isArray(suggestion.warnings) ? suggestion.warnings : [];
        const members = candidates
            .map(m => `<span class="badge badge-neutral">${UI.escapeHTML(m.name)} · ${UI.escapeHTML(m.category_label || m.category || 'Jurado')}</span>`)
            .join('');
        info.className = warnings.length ? 'alert alert-warning' : 'alert alert-info';
        info.innerHTML = `
            <i data-lucide="dices" width="16" height="16"></i>
            <div style="width:100%">
                <p class="font-bold">Docentes sugeridos: ${candidates.length}</p>
                <div class="flex flex-wrap gap-1 my-1">${members}</div>
                <p style="font-size:.78rem">Asigne manualmente Presidente, Secretario, Vocal, Accesitario 1 y Accesitario 2 antes de confirmar.</p>
                ${warnings.map(w => `<p style="font-size:.78rem">⚠️ ${UI.escapeHTML(w)}</p>`).join('')}
            </div>`;
        info.classList.remove('hidden');
        UI.refreshIcons();
    }

    const warnings = Array.isArray(suggestion.warnings) ? suggestion.warnings : [];
    UI.notify(
        warnings.length
            ? 'Terna propuesta con observaciones: revise los avisos antes de confirmar.'
            : 'Docentes sugeridos. Falta asignar manualmente los cargos.',
        warnings.length ? 'warning' : 'success'
    );
}

async function showThesisDetails(id) {
    const info = document.getElementById('thesisInfo');
    if (!info) return;

    if (!id) {
        info.className = 'alert alert-info';
        info.innerHTML = `
            <i data-lucide="info" width="16" height="16"></i>
            <p>Sin selección</p>`;
        UI.refreshIcons();
        return;
    }

    const thesis = await (window.services?.theses?.get(id) || api.get(`/theses/${id}`));

    if (!thesis || thesis.error || !thesis.title) {
        info.className = 'alert alert-danger';
        info.innerHTML = `
            <i data-lucide="alert-circle" width="16" height="16"></i>
            <p>No se pudieron cargar los detalles del expediente.</p>`;
        UI.refreshIcons();
        return;
    }

    // El asesor del expediente queda excluido de la terna (regla UNHEVAL).
    currentAdvisorId = thesis.advisor_teacher_id
        || (cachedThesesForAssign.find(t => String(t.id) === String(id)) || {}).advisor_teacher_id
        || null;
    syncJuryAssignmentOptions();

    info.className = 'alert alert-info';
    info.innerHTML = `
        <i data-lucide="file-text" width="16" height="16"></i>
        <div class="stack-xs" style="width:100%">
            <p class="font-bold" style="color:var(--c-slate-900)">${UI.escapeHTML(thesis.title)}</p>
            <div class="row-between"><span class="text-muted">Tesista</span>
                <strong>${UI.escapeHTML(thesis.author || 'No disponible')}</strong></div>
            <div class="row-between"><span class="text-muted">Código</span>
                <strong>${UI.escapeHTML(thesis.student_code || 'No disponible')}</strong></div>
            <div class="row-between"><span class="text-muted">Asesor del expediente</span>
                <strong>${UI.escapeHTML(thesis.advisor_name || 'No asignado')}</strong></div>
            <div class="row-between"><span class="text-muted">Registro</span>
                <strong>${UI.escapeHTML(UI.formatDateTime(thesis.submission_date))}</strong></div>
        </div>`;
    UI.refreshIcons();
}

async function assignJury() {
    const button = document.getElementById('assignJuryBtn');
    const thesisId = document.getElementById('thesisSelect')?.value;
    const juries = JURY_MEMBER_SELECT_IDS.map((memberId, index) => ({
        teacher_id: Number(document.getElementById(memberId)?.value || 0),
        role: document.getElementById(JURY_ROLE_SELECT_IDS[index])?.value || ''
    }));

    if (!thesisId || juries.some((jury) => !jury.teacher_id || !jury.role)) {
        UI.notify('Seleccione el expediente, los cinco jurados y el cargo manual de cada uno.', 'error');
        return;
    }

    const teacherIds = juries.map((jury) => jury.teacher_id);
    if (new Set(teacherIds).size !== juries.length) {
        UI.notify('Los 5 especialistas deben ser personas diferentes.', 'error');
        return;
    }

    const roles = juries.map((jury) => jury.role);
    if (
        new Set(roles).size !== REQUIRED_JURY_ROLES.length
        || REQUIRED_JURY_ROLES.some((role) => !roles.includes(role))
    ) {
        UI.notify('Asigne una vez cada cargo: Presidente, Secretario, Vocal, Accesitario 1 y Accesitario 2.', 'error');
        return;
    }

    // El asesor designado no puede ser jurado de su propia tesis.
    const advisorId = currentAdvisorId
        || (cachedThesesForAssign.find(t => String(t.id) === String(thesisId)) || {}).advisor_teacher_id;
    if (advisorId && teacherIds.some(id => String(id) === String(advisorId))) {
        UI.notify('El asesor del expediente no puede integrar el jurado evaluador.', 'error');
        return;
    }

    UI.setLoading(button, true, 'Asignando…');

    const response = await (window.services?.juries?.assign(thesisId, juries) || api.post(`/theses/${thesisId}/assign-jury`, { juries }));

    UI.setLoading(button, false);

    if (response && response.error) {
        UI.notify(`No se pudo asignar la terna: ${response.error}`, 'error');
        return;
    }

    const total = (response && response.count) || juries.length;
    const warnings = (response && Array.isArray(response.warnings)) ? response.warnings.join(' ') : '';
    UI.notify(
        `Terna asignada con ${total} jurados: 3 titulares activos y 2 accesitarios en reserva.`
        + (warnings ? ` Nota: ${warnings}` : ''),
        'success'
    );
    setTimeout(() => { window.location.href = 'expedientes.php'; }, 1400);
}

/* ===================================================================== */
/* Utilidades y acciones transversales                                   */
/* ===================================================================== */

/** Abre o descarga un documento del expediente enviando el token JWT. */
async function openThesisDocument(documentId, asDownload) {
    if (!documentId) return;
    const endpoint = `/documents/file/${documentId}${asDownload ? '?download=1' : ''}`;

    if (!asDownload) {
        const tab = window.open('', '_blank');
        try {
            const blob = await api.getBlob(endpoint);
            const blobUrl = window.URL.createObjectURL(blob);
            if (tab) tab.location.href = blobUrl;
            else window.open(blobUrl, '_blank');
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
        } catch (e) {
            if (tab) tab.close();
            UI.notify(`No se pudo abrir el documento: ${e.message || 'Error desconocido'}`, 'error');
        }
        return;
    }

    try {
        const blob = await api.getBlob(endpoint);
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `documento_${documentId}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(blobUrl);
    } catch (e) {
        UI.notify(`No se pudo descargar el documento: ${e.message || 'Error desconocido'}`, 'error');
    }
}

/** Fila de tabla con un único mensaje centrado. */
/* ===================================================================== */
/* Acciones de Secretaría: filtro formal y sustentación (Etapa 3)        */
/* ===================================================================== */

function closeSecActionModal() {
    const modal = document.getElementById('secActionModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
}

async function openSecAction(kind, id) {
    const modal = document.getElementById('secActionModal');
    const body = document.getElementById('secActionBody');
    const title = document.getElementById('secActionTitle');
    if (!modal || !body) return;

    // Sustentación se gestiona en Agenda para evitar flujos duplicados.
    if (kind !== 'formal') {
        window.location.href = `agenda.php?id=${encodeURIComponent(id)}`;
        return;
    }

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    body.innerHTML = '<p class="text-muted text-center" style="padding:1rem"><span class="spinner"></span> Cargando expediente…</p>';

    const thesis = await api.get(`/theses/${id}`);
    if (!thesis || thesis.error || !thesis.title) {
        body.innerHTML = '<p class="text-danger">No se pudo cargar el expediente.</p>';
        return;
    }

    title.textContent = 'Revisión formal de requisitos';
    const status = thesis.formal_review_status || 'PENDIENTE';
    body.innerHTML = `
        <div class="alert alert-info">
            <i data-lucide="file-text" width="16" height="16"></i>
            <div style="width:100%">
                <p class="font-bold">${UI.escapeHTML(thesis.title)}</p>
                <p class="text-muted" style="font-size:.8rem">
                    ${UI.escapeHTML(thesis.author || 'Tesista')} ·
                    Asesor: ${UI.escapeHTML(thesis.advisor_name || 'Sin asignar')}
                </p>
                <p style="font-size:.8rem">Revisión formal actual: <strong>${UI.escapeHTML(status)}</strong></p>
                ${thesis.formal_review_note ? `<p style="font-size:.8rem">Observación: ${UI.escapeHTML(thesis.formal_review_note)}</p>` : ''}
            </div>
        </div>
        <p class="text-muted" style="font-size:.8rem">
            Verifique legibilidad, recibo de pago y carta del asesor. Si falta algo, devuelva el expediente indicando el motivo.
        </p>
        <div class="field">
            <label for="secFormalReason" class="label">Motivo (obligatorio al devolver)</label>
            <textarea id="secFormalReason" class="textarea" rows="3" placeholder="Ej.: falta la carta de aceptación del asesor"></textarea>
        </div>
        <div class="row gap-2 row-wrap">
            <button type="button" class="btn btn-primary" onclick="submitFormalReview('${encodeURIComponent(id)}','approve')">
                <i data-lucide="check-circle-2" width="15" height="15"></i><span>Aprobar requisitos</span>
            </button>
            <button type="button" class="btn btn-danger" onclick="submitFormalReview('${encodeURIComponent(id)}','return')">
                <i data-lucide="undo-2" width="15" height="15"></i><span>Devolver al tesista</span>
            </button>
        </div>`;
    UI.refreshIcons();
}

async function submitFormalReview(id, action) {
    const reason = (document.getElementById('secFormalReason')?.value || '').trim();
    if (action === 'return' && !reason) {
        UI.notify('Indique el motivo de la devolución.', 'error');
        return;
    }
    const res = await api.post(`/theses/${id}/formal-review`, { action, reason });
    if (res && res.error) { UI.notify(res.error, 'error'); return; }
    UI.notify(res.message || 'Revisión formal registrada', 'success');
    closeSecActionModal();
    if (typeof loadExpedientes === 'function') loadExpedientes();
    if (typeof loadVerExpediente === 'function') loadVerExpediente();
}

function rowMessage(message, tone, colspan, loading) {
    const color = tone === 'danger' ? 'var(--c-red-600)' : 'var(--c-slate-400)';
    const spinner = loading ? '<span class="spinner"></span> ' : '';
    return `<tr><td colspan="${colspan || 5}" class="text-center"
                style="padding:2.5rem;color:${color}">${spinner}${UI.escapeHTML(message)}</td></tr>`;
}

async function refreshJuryViews(thesisId) {
    if (typeof loadVerExpediente === 'function') await loadVerExpediente();
    if (thesisId && document.getElementById('expJuradosModal')?.classList.contains('hidden') === false) {
        await window.openExpedienteJurados(thesisId);
    }
}

document.addEventListener('click', async (event) => {
    const activate = event.target.closest('[data-activate-accesitario]');
    if (activate) {
        const juryId = activate.dataset.activateAccesitario;
        const thesisId = activate.dataset.thesis;
        const reserve = document.querySelector(`select[data-reserve-for="${juryId}"]`)?.value;
        if (!reserve) {
            UI.notify('Seleccione el accesitario que debe activarse.', 'error');
            return;
        }
        const reserveName = document.querySelector(
            `select[data-reserve-for="${juryId}"] option:checked`
        )?.textContent?.trim() || 'el accesitario seleccionado';
        const confirmed = window.confirm(
            `¿Confirma que desea habilitar a ${reserveName}?\n\n` +
            'El accesitario podrá ver el expediente y evaluar en reemplazo del titular. ' +
            'Mientras permanezca en reserva no tendrá acceso.'
        );
        if (!confirmed) return;
        const reason = window.prompt(
            'Indique el motivo formal para dar permiso de revisión al accesitario:'
        );
        if (reason === null) return;
        if (!reason.trim()) {
            UI.notify('Debe registrar el motivo de la activación del accesitario.', 'error');
            return;
        }
        UI.setLoading(activate, true, 'Activando…');
        try {
            const res = await api.post(`/juries/${juryId}/activate-accesitario`, {
                accesitario_jury_id: Number(reserve),
                reason: reason.trim()
            });
            UI.notify(res?.message || 'Accesitario activado', 'success');
            await refreshJuryViews(thesisId);
        } catch (err) {
            UI.setLoading(activate, false);
            UI.notify(err.message || 'No se pudo activar el accesitario', 'error');
        }
        return;
    }

    const reassign = event.target.closest('[data-reassign-jury]');
    if (reassign) {
        const juryId = reassign.dataset.reassignJury;
        const thesisId = reassign.dataset.thesis;
        const existing = document.querySelector(`select[data-reassign-for="${juryId}"]`);
        if (!existing) {
            UI.setLoading(reassign, true, 'Cargando…');
            try {
                const teachers = await api.get('/juries/available-teachers');
                const options = (Array.isArray(teachers) ? teachers : [])
                    .map(t => `<option value="${t.id}">${UI.escapeHTML(t.name || t.teacher_code || t.id)} · ${UI.escapeHTML(t.category_label || t.category || '')}</option>`)
                    .join('');
                const picker = document.createElement('div');
                picker.className = 'row gap-1.5 row-wrap';
                picker.style.padding = '0 .75rem .75rem';
                picker.innerHTML = `<select class="select" style="width:auto;max-width:16rem;font-size:.6875rem"
                        data-reassign-for="${juryId}">${options}</select>
                    <button type="button" class="btn btn-primary btn-sm" data-confirm-reassign="${juryId}" data-thesis="${thesisId}">
                        Confirmar reemplazo
                    </button>`;
                reassign.closest('div')?.after(picker);
                UI.refreshIcons();
            } catch (err) {
                UI.notify(err.message || 'No se pudo cargar el directorio de docentes', 'error');
            } finally {
                UI.setLoading(reassign, false);
            }
        }
        return;
    }

    const confirm = event.target.closest('[data-confirm-reassign]');
    if (confirm) {
        const juryId = confirm.dataset.confirmReassign;
        const thesisId = confirm.dataset.thesis;
        const teacherId = document.querySelector(`select[data-reassign-for="${juryId}"]`)?.value;
        if (!teacherId) {
            UI.notify('Seleccione el docente reemplazo.', 'error');
            return;
        }
        UI.setLoading(confirm, true, 'Reasignando…');
        try {
            const res = await api.put(`/juries/${juryId}/reassign`, { teacher_id: Number(teacherId) });
            UI.notify(res?.message || 'Jurado reasignado', 'success');
            await refreshJuryViews(thesisId);
        } catch (err) {
            UI.setLoading(confirm, false);
            UI.notify(err.message || 'No se pudo reasignar el jurado', 'error');
        }
    }
});
