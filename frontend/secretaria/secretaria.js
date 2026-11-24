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

/** Solicitudes de estudiantes indexadas por clave. */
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
    if (document.getElementById('thesisSelect') && document.getElementById('presidentSelect')) {
        initAssignView();
    }

    // Vista: subir tesis
    if (document.getElementById('uploadThesisForm')) initUploadView();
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

    const theses = await (window.services?.theses?.list() || api.get('/theses/'));

    if (!Array.isArray(theses)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los expedientes.', 'danger', 4);
        UI.notify('No se pudieron cargar los expedientes.', 'error');
        return;
    }

    setKpi('kpiTotalExpedientes', theses.length);
    setKpi('kpiPorAsignar', theses.filter(t => t.status === 'REGISTRADO').length);
    setKpi('kpiEvaluando', theses.filter(t => t.status === 'EN_REVISION').length);

    const pendingBadge = document.getElementById('pendingAssignCount');
    if (pendingBadge) pendingBadge.textContent = theses.filter(t => t.status === 'REGISTRADO').length;

    if (!theses.length) {
        tbody.innerHTML = rowMessage('No hay expedientes recientes.', 'muted', 4);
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
            <td class="cell-title">
                <span class="truncate" style="display:block;max-width:20rem"
                      title="${UI.escapeAttr(t.title || '')}">
                    ${UI.escapeHTML(t.title || 'Sin título registrado')}
                </span>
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
    renderValidacionRequisitos(thesis);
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
        const matchesStatus = !status
            || thesisStatus === status
            || thesisStatus.replace(/_/g, '') === status.replace(/_/g, '');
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
            'muted', 7
        );
        return;
    }

    const STAGE_LABELS = {
        PROYECTO: 'Etapa 1 · Proyecto',
        BORRADOR: 'Etapa 2 · Borrador',
        SUSTENTACION: 'Etapa 3 · Sustentación',
    };
    tbody.innerHTML = list.map(t => {
        const isUnassigned = t.status === 'REGISTRADO';
        const isClosed = ['APROBADO', 'RECHAZADO', 'SUSTENTADO'].includes(t.status);
        const stageName = STAGE_LABELS[t.current_stage] || `Etapa ${t.stage || 1}`;
        const needsFormal = (t.formal_review_status || 'PENDIENTE') === 'PENDIENTE';
        const isSustentacion = t.current_stage === 'SUSTENTACION';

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
            <td class="cell-title">
                <span class="truncate" style="display:block;max-width:20rem"
                      title="${UI.escapeAttr(t.title)}">
                    ${UI.escapeHTML(t.title || 'Sin título registrado')}
                </span>
            </td>
            <td><span class="badge badge-neutral">${UI.escapeHTML(stageName)}</span></td>
            <td>${t.status === 'EN_REVISION'
                ? `<button type="button" class="badge badge-primary" style="cursor:pointer" onclick="openExpedienteJurados('${encodeURIComponent(t.id)}')" title="Ver jurados asignados">En revisi&oacute;n</button>`
                : UI.statusBadge(t.status)}</td>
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
                        ? `<button type="button" class="btn btn-primary btn-sm" onclick="openSecAction('sustentacion','${encodeURIComponent(t.id)}')" title="Programar sustentación y cerrar expediente">
                               <i data-lucide="calendar-check" width="14" height="14"></i><span>Sustentación</span>
                           </button>` : ''}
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
/* Detalle: Gestión (Validación de requisitos / Jurados / Estado)         */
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
            <span class="eyebrow">Semáforo de 15 días hábiles (validación formal)</span>
            <span class="badge badge-${info.tone}"><span class="status-dot"></span>${UI.escapeHTML(info.label)}</span>
        </div>
        <div class="progress is-${info.tone}" style="height:.375rem"><span style="width:${info.progress}%"></span></div>
        <p class="text-muted" style="font-size:.6875rem">
            ${thesis.traffic_light && thesis.traffic_light.state ? `Estado del plazo: ${UI.escapeHTML(thesis.traffic_light.state)}` : ''}
            ${thesis.due_date ? ` · Vencimiento: ${UI.escapeHTML(thesis.due_date)}` : ''}
        </p>`;
    UI.refreshIcons();
}

const REQUISITOS_FORMAL = [
    { type: 'BOLETA_PAGO', label: 'Recibo de pago', hint: 'Recibo de pago normalizado por Secretaría' },
    { type: 'REPORTE_SIMILITUD', label: 'Reporte de similitud (Turnitin)', hint: 'Percentaje de similitud y fecha de carga' },
    { type: 'CONSTANCIA_SIMILITUD', label: 'Constancia de similitud', hint: 'Formulario complementario (por reglamento)' },
    { type: 'CARTA_APROBACION', label: 'Carta de aceptación del asesor', hint: 'Firma del docente asesor sobre la tesis' }
];

function requisitoCardHtml(req, thesis) {
    const docs = Array.isArray(thesis.documents) ? thesis.documents : [];
    const doc = docs.find(d => String(d.type || '').toUpperCase() === req.type);
    const present = !!doc;
    const viewBtn = doc
        ? `<a href="ver-expediente.php?id=${encodeURIComponent(thesis.id)}" class="btn btn-ghost btn-sm">Ver</a>`
        : '';
    return `
        <article class="requisito-card ${present ? 'is-present' : 'is-missing'}">
            <span class="requisito-icon"><i data-lucide="${present ? 'check-circle-2' : 'alert-circle'}" class="w-4 h-4"></i></span>
            <div class="min-w-0">
                <p class="requisito-name">${UI.escapeHTML(req.label)}</p>
                <p class="requisito-hint">${UI.escapeHTML(req.hint)}</p>
            </div>
            <span class="badge ${present ? 'badge-success' : 'badge-danger'}">${present ? 'Presente' : 'Falta'}</span>
            ${viewBtn}
        </article>`;
}

function renderValidacionRequisitos(thesis) {
    const root = document.getElementById('expDetTab1');
    if (!root) return;
    root.innerHTML = `
        <section class="requisitos-section">
            <div class="doc-upload-head">
                <p class="eyebrow">Validación de requisitos</p>
                <p class="doc-upload-sub">Pago, similitud y carta del asesor</p>
            </div>
            <div class="requisitos-grid">
                ${REQUISITOS_FORMAL.map(r => requisitoCardHtml(r, thesis)).join('')}
            </div>
            <div class="row gap-2 mt-4">
                <button type="button" class="btn btn-primary"
                        onclick="openSecAction('formal','${encodeURIComponent(thesis.id)}')">Aprobar requisitos</button>
                <button type="button" class="btn btn-danger"
                        onclick="openSecAction('formal','${encodeURIComponent(thesis.id)}')">Devolver al tesista</button>
            </div>
        </section>`;
    UI.refreshIcons();
}

/* --- Jurados (tab 2) --- */

let expDetTeachers = [];

async function fetchExpDetTeachers() {
    if (!expDetTeachers.length) {
        try {
            expDetTeachers = await (window.services?.users?.teachers() || api.get('/users/teachers')) || [];
        } catch (e) { expDetTeachers = []; }
    }
    return expDetTeachers;
}

function renderAssignForm() {
    const box = document.getElementById('expDetAssignForm');
    if (!box || !expDetTeachers.length) {
        if (box) box.innerHTML = '';
        return;
    }
    const opts = (cat) => expDetTeachers
        .filter(t => (t.category || 'AUXILIAR') === cat)
        .map(t => `<option value="${t.id}">${UI.escapeHTML(t.name)}</option>`)
        .join('');
    box.innerHTML = `
        <div class="doc-upload-head">
            <p class="eyebrow">Conformar el jurado evaluador</p>
            <span class="badge badge-neutral">4 cargos obligatorios</span>
        </div>
        <div class="assign-form">
            <label class="field" style="width:100%">
                <span class="label">Presidente *</span>
                <select id="expDetPresident" class="select">${opts('PRINCIPAL')}</select>
            </label>
            <label class="field" style="width:100%">
                <span class="label">Secretario *</span>
                <select id="expDetSecretary" class="select">${opts('PRINCIPAL')}</select>
            </label>
            <label class="field" style="width:100%">
                <span class="label">Vocal *</span>
                <select id="expDetVocal" class="select">${opts('PRINCIPAL')}</select>
            </label>
            <label class="field" style="width:100%">
                <span class="label">Accesitario (auxiliar)</span>
                <select id="expDetAccesitario" class="select">${opts('AUXILIAR')}</select>
            </label>
        </div>`;
    UI.refreshIcons();
}

function renderAsignJurado(thesis) {
    const root = document.getElementById('expDetTab2');
    if (!root) return;
    const juries = Array.isArray(thesis.juries) ? thesis.juries : [];
    root.innerHTML = `
        <div class="row-between">
            <h3 class="section-title">Asignación de Jurado</h3>
            <button type="button" class="btn btn-primary" onclick="assignJuryFromDet('${encodeURIComponent(thesis.id)}')">
                Asignar jurado
            </button>
        </div>
        <div id="expDetJuriesList" style="margin-top:.75rem">
            ${buildJuradosAsignadosMarkup(juries)}
        </div>
        <div id="expDetAssignForm"></div>
        <div id="expDetAssignWarning" style="margin-top:.5rem"></div>`;
    fetchExpDetTeachers().then(renderAssignForm);
    UI.refreshIcons();
}

function assignJuryFromDet(thesisId) {
    const read = id => document.getElementById(id)?.value || '';
    const ids = {
        president: read('expDetPresident'),
        secretary: read('expDetSecretary'),
        vocal: read('expDetVocal'),
        accesitario: read('expDetAccesitario')
    };
    const warning = document.getElementById('expDetAssignWarning');
    const showError = msg => warning && (warning.innerHTML = msg ? `<p class="text-danger" style="font-size:.8125rem">${UI.escapeHTML(msg)}</p>` : '');

    if (!ids.president || !ids.secretary || !ids.vocal || !ids.accesitario) {
        showError('Seleccione Presidente, Secretario, Vocal y Accesitario.');
        return;
    }
    const all = [ids.president, ids.secretary, ids.vocal, ids.accesitario];
    if (new Set(all).size !== all.length) {
        showError('El Presidente, Secretario, Vocal y Accesitario deben ser personas distintas.');
        return;
    }
    const advisorId = String(currentAdvisorId || ((cachedThesesForAssign.find(t => String(t.id) === String(thesisId)) || {}).advisor_teacher_id));
    if (advisorId && advisorId !== 'undefined' && all.some(id => String(id) === advisorId)) {
        showError('El asesor del expediente no puede integrar el jurado.');
        return;
    }
    showError();

    const juries = [
        { teacher_id: parseInt(ids.president, 10), role: 'PRESIDENTE' },
        { teacher_id: parseInt(ids.secretary, 10), role: 'SECRETARIO' },
        { teacher_id: parseInt(ids.vocal, 10), role: 'VOCAL' },
        { teacher_id: parseInt(ids.accesitario, 10), role: 'ASESOR' }
    ];
    UI.setLoading(document.getElementById('assignJuryBtn'), true);
    api.post(`/theses/${encodeURIComponent(thesisId)}/assign-jury`, { juries })
        .then(res => {
            if (res && res.error) { UI.notify(res.error, 'error'); return; }
            UI.notify(`Terna asignada. Se asignaron ${(res && res.count) || 4} jurado(s).`,  'success');
            renderAsignJurado(res && res.thesis ? res.thesis : (cachedThesesForAssign.find(t => String(t.id) === String(thesisId)) || {}));
        });
}

/* --- Estado del flujo (tab 3) --- */

function renderEstadoFlujo(thesis) {
    const root = document.getElementById('expDetTab3');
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
            <div class="flow-actions">
                <button type="button" class="btn btn-outline" onclick="openSecAction('formal','${encodeURIComponent(thesis.id)}')">Derivar expediente al tesista</button>
            </div>
        </section>`;
    UI.refreshIcons();
}

window.expDetTab = function (tabId) {
    document.querySelectorAll('#verExpTabs .ver-exp-tab').forEach(t => {
        const active = t.dataset.tab === tabId;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.ver-exp-tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== tabId));
};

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
    const subtitleEl = document.getElementById('verExpSubtitle');
    const infoBox = document.getElementById('expedienteInfoBox');
    if (!infoBox) return;

    const code = thesis.expediente_code || UI.expedientCode(thesis.id);
    if (titleEl) titleEl.textContent = code;
    if (subtitleEl) subtitleEl.textContent = thesis.title || 'Sin título registrado';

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
            <div class="row-between"><span class="text-muted">Código de estudiante</span>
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

function buildJuradosAsignadosMarkup(juries) {
    const roleLabels = {
        'PRESIDENTE': 'Presidente',
        'SECRETARIO': 'Secretario',
        'VOCAL': 'Vocal',
        'ASESOR': 'Asesor (docente auxiliar)',
        'AUDITOR': 'Auditor',
        'VOCAL_SUPLENTE': 'Vocal suplente',
        'JURADO': 'Jurado'
    };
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
    if (!juries.length) {
        return `<p class="text-muted text-center" style="padding:2rem;font-size:.8125rem">A?n no se han asignado jurados a este expediente.</p>`;
    }
    return `
        <div class="stack-xs" style="width:100%">
            ${juries.map(j => `
            <div class="list-item">
                <div class="row gap-2 min-w-0">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(j.teacher_name))}</div>
                    <div class="min-w-0">
                        <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                            ${UI.escapeHTML(j.teacher_name || 'Jurado no disponible')}
                        </p>
                        <span class="text-muted" style="font-size:.6875rem">
                            ${UI.escapeHTML(roleLabels[j.role] || j.role || 'Jurado')}
                        </span>
                    </div>
                </div>
                <div class="row gap-2 shrink-0">
                    ${evalBadge(j.evaluation_status)}
                </div>
            </div>`).join('')}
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
    body.innerHTML = buildJuradosAsignadosMarkup(juries);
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
        'INFORME_JURADO': 'Informe firmado del jurado'
    };

    documentosBox.innerHTML = `
        <div class="stack-xs" style="width:100%">
            ${docs.map(d => `
            <div class="list-item">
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
        </div>`;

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

function initAssignView() {
    const thesisSelect = document.getElementById('thesisSelect');

    loadAsignacionJurado();

    thesisSelect.addEventListener('change', (e) => showThesisDetails(e.target.value));

    const button = document.getElementById('assignJuryBtn');
    if (button) button.addEventListener('click', assignJury);

    document.getElementById('suggestCommitteeBtn')?.addEventListener('click', suggestCommittee);

    // Evita que la misma persona integre la terna dos veces.
    const allSelectIds = ['presidentSelect', 'secretarySelect', 'vocalSelect', 'auxiliarSelect', 'auditorSelect'];
    allSelectIds.forEach((id) => {
        const select = document.getElementById(id);
        if (!select) return;
        select.addEventListener('change', () => syncTeacherOptions(allSelectIds));
    });
}

async function loadAsignacionJurado() {
    const [theses, teachers] = await Promise.all([
        (window.services?.theses?.list() || api.get('/theses/')),
        (window.services?.users?.teachers() || api.get('/users/teachers'))
    ]);

    if (!Array.isArray(theses) || !Array.isArray(teachers)) {
        const message = 'No se pudieron cargar los datos requeridos.';
        ['thesisSelect', 'presidentSelect', 'secretarySelect', 'vocalSelect', 'auxiliarSelect', 'auditorSelect'].forEach((id) => {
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

    // Regla UNHEVAL: los 3 roles obligatorios solo pueden recaer en
    // jurados PRINCIPAL; el asesor en un AUXILIAR y el auditor en un AUDITOR.
    const optionFor = (t) => `<option value="${t.id}">${UI.escapeHTML(t.name)}</option>`;
    const byCategory = (category) => teachers.filter(t => (t.category || 'AUXILIAR') === category);

    const principalOptions = '<option value="">— Seleccione jurado —</option>' +
        byCategory('PRINCIPAL').map(optionFor).join('');
    ['presidentSelect', 'secretarySelect', 'vocalSelect'].forEach((id) => {
        const select = document.getElementById(id);
        if (select) select.innerHTML = principalOptions;
    });

    const auxiliarOptions = '<option value="">— Jurado auxiliar —</option>' +
        byCategory('AUXILIAR').map(optionFor).join('');
    const auxiliarSelect = document.getElementById('auxiliarSelect');
    if (auxiliarSelect) auxiliarSelect.innerHTML = auxiliarOptions;

    const auditorOptions = '<option value="">— Jurado auditor —</option>' +
        byCategory('AUDITOR').map(optionFor).join('');
    const auditorSelect = document.getElementById('auditorSelect');
    if (auditorSelect) auditorSelect.innerHTML = auditorOptions;

    // Avisos tempranos si falta alguna categoría (la terna no se podrá armar).
    const missing = [];
    if (byCategory('PRINCIPAL').length < 3) missing.push('al menos 3 jurados PRINCIPAL');
    if (!byCategory('AUXILIAR').length) missing.push('un jurado AUXILIAR');
    if (!byCategory('AUDITOR').length) missing.push('un jurado AUDITOR');
    if (missing.length) {
        UI.notify(`Para conformar la terna faltan: ${missing.join(', ')}. `
            + 'Asigne la categoría en Administración → Usuarios.', 'warning');
    }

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
 * Propone la terna aplicando la regla de categorías (GET /juries/committee-suggestion).
 * Los PRINCIPAL siempre entran; un AUXILIAR y un AUDITOR se eligen al azar.
 * La propuesta solo rellena los selects: Secretaría puede cambiarla antes de confirmar.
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

    const main = suggestion.main || [];
    const extras = suggestion.extras || [];

    // Los 3 principales ocupan los roles obligatorios (PRESIDENTE, SECRETARIO, VOCAL).
    ['presidentSelect', 'secretarySelect', 'vocalSelect'].forEach((selectId, index) => {
        const select = document.getElementById(selectId);
        if (select && main[index]) select.value = String(main[index].teacher_id);
    });

    extras.forEach((member) => {
        const select = document.getElementById(
            member.category === 'AUDITOR' ? 'auditorSelect' : 'auxiliarSelect'
        );
        if (select) select.value = String(member.teacher_id);
    });

    syncTeacherOptions(['presidentSelect', 'secretarySelect', 'vocalSelect', 'auxiliarSelect', 'auditorSelect']);

    if (info) {
        const warnings = Array.isArray(suggestion.warnings) ? suggestion.warnings : [];
        const members = [...main, ...extras]
            .map(m => `<li>${UI.escapeHTML(m.role)}: ${UI.escapeHTML(m.name)}</li>`)
            .join('');
        info.className = warnings.length ? 'alert alert-warning' : 'alert alert-info';
        info.innerHTML = `
            <i data-lucide="dices" width="16" height="16"></i>
            <div style="width:100%">
                <p class="font-bold">Propuesta generada (${main.length} principales + ${extras.length} complementos)</p>
                <ul style="margin:.35rem 0 .35rem 1rem;font-size:.8rem;list-style:disc">${members}</ul>
                ${warnings.map(w => `<p style="font-size:.78rem">⚠️ ${UI.escapeHTML(w)}</p>`).join('')}
            </div>`;
        info.classList.remove('hidden');
        UI.refreshIcons();
    }

    const warnings = Array.isArray(suggestion.warnings) ? suggestion.warnings : [];
    UI.notify(
        warnings.length
            ? 'Terna propuesta con observaciones: revise los avisos antes de confirmar.'
            : 'Terna propuesta según la regla de categorías.',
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
            <p>Seleccione un expediente para visualizar sus detalles.</p>`;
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
    syncTeacherOptions(['presidentSelect', 'secretarySelect', 'vocalSelect', 'auxiliarSelect', 'auditorSelect']);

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
    const president = document.getElementById('presidentSelect')?.value;
    const secretary = document.getElementById('secretarySelect')?.value;
    const vocal = document.getElementById('vocalSelect')?.value;
    const auxiliar = document.getElementById('auxiliarSelect')?.value;
    const auditor = document.getElementById('auditorSelect')?.value;

    // Los 5 miembros son OBLIGATORIOS según la regla de categorías.
    if (!thesisId || !president || !secretary || !vocal) {
        UI.notify('Seleccione un expediente y los 3 miembros principales de la terna.', 'error');
        return;
    }
    if (!auxiliar || !auditor) {
        UI.notify('Seleccione el jurado auxiliar (asesor) y el jurado auditor.', 'error');
        return;
    }

    // Los 3 jurados principales deben ser personas distintas
    const required = [president, secretary, vocal];
    if (new Set(required).size !== 3) {
        UI.notify('Los 3 jurados principales deben ser personas diferentes.', 'error');
        return;
    }

    // Construir la lista de jurados: 3 principales + auxiliar + auditor.
    const juries = [
        { teacher_id: parseInt(president, 10), role: 'PRESIDENTE' },
        { teacher_id: parseInt(secretary, 10), role: 'SECRETARIO' },
        { teacher_id: parseInt(vocal, 10), role: 'VOCAL' },
        { teacher_id: parseInt(auxiliar, 10), role: 'ASESOR' },
        { teacher_id: parseInt(auditor, 10), role: 'AUDITOR' }
    ];

    // Ningún jurado puede repetirse en la terna completa
    const allIds = juries.map(j => j.teacher_id);
    if (new Set(allIds).size !== allIds.length) {
        UI.notify('Ningún jurado puede ocupar dos roles en la terna.', 'error');
        return;
    }

    // El asesor designado no puede ser jurado de su propia tesis.
    const advisorId = currentAdvisorId
        || (cachedThesesForAssign.find(t => String(t.id) === String(thesisId)) || {}).advisor_teacher_id;
    if (advisorId && allIds.some(id => String(id) === String(advisorId))) {
        UI.notify('El asesor del expediente no puede integrar el jurado.', 'error');
        return;
    }

    if (juries.length > 5) {
        UI.notify('La terna admite como máximo 5 jurados (3 principales + auxiliar + auditor).', 'error');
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
    UI.notify(`Terna asignada con ${total} jurado(s). Los 15 días hábiles han comenzado a contar.`, 'success');
    setTimeout(() => { window.location.href = 'expedientes.php'; }, 1400);
}

/* ===================================================================== */
/* Registro y subida oficial                                             */
/* ===================================================================== */

function initUploadView() {
    setupDropZone();

    document.getElementById('uploadThesisForm')?.addEventListener('submit', handleUploadSubmit);
    document.getElementById('resetFormBtn')?.addEventListener('click', resetForm);

    document.getElementById('downloadSelectedBtn')?.addEventListener('click', () => {
        downloadSubmittedDocument(document.getElementById('thesisId')?.value || null);
    });

    const solicitud = document.getElementById('solicitudSelect');
    if (solicitud) solicitud.addEventListener('change', (e) => loadStudentRequestData(e.target.value));

    if (document.getElementById('solicitudSelect') || document.getElementById('pendingRequestsContainer')) {
        loadPendingStudentRequests();
    }
}

function setupDropZone() {
    const dropZone = document.getElementById('secretaryDropZone');
    const fileInput = document.getElementById('officialPdfInput');
    if (!dropZone || !fileInput) return;

    const openPicker = () => fileInput.click();
    dropZone.addEventListener('click', openPicker);
    dropZone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); }
    });

    ['dragenter', 'dragover'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.add('is-dragging');
        });
    });

    ['dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.remove('is-dragging');
        });
    });

    dropZone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files.length) applySelectedFile(files[0], fileInput);
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) applySelectedFile(fileInput.files[0], fileInput);
    });
}

/** Valida extensión y tamaño, y refleja el archivo elegido en la interfaz. */
function applySelectedFile(file, fileInput) {
    const dropZone = document.getElementById('secretaryDropZone');
    const nameDisplay = document.getElementById('secretaryFileName');
    const textEl = document.getElementById('fileNameText');

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isPdf = ext === 'pdf' || file.type === 'application/pdf';

    if (!isPdf) {
        UI.notify('Formato no permitido. El expediente de tesis solo acepta archivos PDF.', 'error');
        fileInput.value = '';
        nameDisplay?.classList.add('hidden');
        dropZone?.classList.remove('is-filled');
        return;
    }

    const MAX_MB = 20;
    if (file.size > MAX_MB * 1024 * 1024) {
        UI.notify(`El archivo excede el límite de ${MAX_MB} MB permitido.`, 'error');
        fileInput.value = '';
        nameDisplay?.classList.add('hidden');
        dropZone?.classList.remove('is-filled');
        return;
    }

    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);

    if (textEl) {
        textEl.textContent = `PDF seleccionado: ${file.name} (${sizeMb} MB)`;
    }
    nameDisplay?.classList.remove('hidden');
    dropZone?.classList.add('is-filled');
    UI.refreshIcons();
}

function getDocumentTypeFromFile(fileName) {
    /* El expediente de tesis solo admite PDF (todos los documentos se guardan como PDF_TESIS). */
    return 'PDF_TESIS';
}

/**
 * Solicitudes del tesista aún pendientes de que Secretaría las tramite.
 * Solo entran los estudiantes sin expediente o con expediente en REGISTRADO
 * (validado pero todavía sin terna de jurados).
 */
async function loadPendingStudentRequests() {
    const select = document.getElementById('solicitudSelect');
    const container = document.getElementById('pendingRequestsContainer');
    const badge = document.getElementById('pendingRequestsBadge');

    resetForm();

    const [students, theses] = await Promise.all([
        (window.services?.users?.students() || api.get('/users/students')),
        (window.services?.theses?.list() || api.get('/theses/'))
    ]);

    pendingStudentRequests = {};

    const thesisList = Array.isArray(theses) ? theses : [];

    // El listado de expedientes incluye `members[].student_id`: por ahí se ata
    // el tesista a su solicitud. El nombre solo queda como respaldo.
    const thesisOf = (student) => thesisList.find(t =>
        (Array.isArray(t.members)
            && t.members.some(m => String(m.student_id) === String(student.id)))
        || String(t.author || '').trim() === String(student.name || '').trim()
    ) || null;

    const pending = (Array.isArray(students) ? students : []).filter((student) => {
        const thesis = thesisOf(student);
        return !thesis || thesis.status === 'REGISTRADO';
    });

    pending.forEach((student) => {
        const thesis = thesisOf(student);
        pendingStudentRequests[`req_${student.id}`] = {
            thesis_id: thesis ? thesis.id : null,
            code: student.student_code,
            name: student.name,
            email: student.email,
            faculty: student.faculty,
            school: student.school,
            title: thesis ? (thesis.title || '') : '',
            advisor: thesis ? (thesis.advisor_name || '') : '',
            status: thesis ? thesis.status : null,
            state: thesis ? 'Pendiente de validación' : 'Sin expediente registrado',
            expediente: (thesis && thesis.expediente_code) || UI.expedientCode(student.id)
        };
    });

    const keys = Object.keys(pendingStudentRequests);
    if (badge) badge.textContent = `${keys.length} pendiente${keys.length !== 1 ? 's' : ''}`;

    if (select) {
        select.innerHTML = '<option value="">— Seleccionar solicitud pendiente —</option>' +
            keys.map(key => {
                const req = pendingStudentRequests[key];
                return `<option value="${key}">
                            ${UI.escapeHTML(req.expediente)} | ${UI.escapeHTML(req.name)} (${UI.escapeHTML(req.code)})
                        </option>`;
            }).join('');
        select.value = '';
    }

    if (!container) return;

    if (!keys.length) {
        container.innerHTML = `
            <p class="text-muted text-center" style="font-size:.75rem;padding:.75rem">
                No hay solicitudes pendientes de validación.
            </p>`;
        return;
    }

    container.innerHTML = keys.map(key => {
        const req = pendingStudentRequests[key];
        return `
        <div class="list-item">
            <div class="min-w-0">
                <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                    ${UI.escapeHTML(req.name || 'Sin nombre')} (${UI.escapeHTML(req.code || '—')})
                </p>
                <span class="text-muted" style="font-size:.6875rem">
                    ${UI.escapeHTML(req.school || 'Sin escuela')} · ${UI.escapeHTML(req.expediente)}
                    · ${UI.escapeHTML(req.state)}
                </span>
            </div>
            <button type="button" class="btn btn-outline btn-sm shrink-0" data-request-key="${key}">
                <i data-lucide="download" width="13" height="13"></i>
                <span>Cargar</span>
            </button>
        </div>`;
    }).join('');

    // Delegación: un solo listener para todas las tarjetas.
    container.querySelectorAll('[data-request-key]').forEach((button) => {
        button.addEventListener('click', () => loadStudentRequestData(button.dataset.requestKey));
    });

    UI.refreshIcons();
}

/** Vuelca los datos de una solicitud en el formulario (o limpia si no hay clave). */
function loadStudentRequestData(key) {
    const fields = {
        studentCode: 'code',
        studentName: 'name',
        studentEmail: 'email',
        facultyInput: 'faculty',
        schoolInput: 'school',
        thesisTitle: 'title',
        advisorName: 'advisor',
        expedienteCode: 'expediente',
        thesisId: 'thesis_id'
    };

    const request = pendingStudentRequests[key];

    if (!key || !request) {
        Object.keys(fields).forEach((elementId) => {
            const el = document.getElementById(elementId);
            if (el) el.value = '';
        });
        const select = document.getElementById('solicitudSelect');
        if (select) select.value = '';
        setSubmittedDocument(null);
        return;
    }

    Object.entries(fields).forEach(([elementId, property]) => {
        const el = document.getElementById(elementId);
        // Siempre se reescribe (a vacío si no hay dato): al cambiar de solicitud
        // no debe quedar nada de la anterior, sobre todo `thesisId`.
        if (el) el.value = request[property] == null ? '' : request[property];
    });

    const select = document.getElementById('solicitudSelect');
    if (select) select.value = key;

    loadSubmittedDocument(request.thesis_id);
}

/**
 * Muestra el documento que ya envió el estudiante y oculta el paso de subida.
 * Así Secretaría solo valida y asigna la terna (no vuelve a cargar el PDF).
 */
function setSubmittedDocument(doc) {
    const box = document.getElementById('studentDocumentBox');
    const nameEl = document.getElementById('studentDocumentName');
    const uploadBox = document.getElementById('officialUploadBox');
    const fileInput = document.getElementById('officialPdfInput');
    const submitLabel = document.querySelector('#uploadSubmitBtn span');

    const hasDoc = Boolean(doc);

    if (box) box.classList.toggle('hidden', !hasDoc);
    if (uploadBox) uploadBox.classList.toggle('hidden', hasDoc);
    if (nameEl) {
        nameEl.textContent = hasDoc
            ? `${doc.file_name || 'Documento de tesis'}${doc.uploaded_at ? ' · ' + UI.formatDateTime(doc.uploaded_at) : ''}`
            : '—';
    }
    if (hasDoc && fileInput) fileInput.value = '';
    if (submitLabel) {
        submitLabel.textContent = hasDoc
            ? 'Validar expediente y asignar jurados'
            : 'Guardar y registrar expediente';
    }

    UI.refreshIcons();
}

/** Recupera el PDF ya adjunto al expediente (el que envió el estudiante). */
async function loadSubmittedDocument(thesisId) {
    if (!thesisId) {
        setSubmittedDocument(null);
        return;
    }

    const thesis = await (window.services?.theses?.get(thesisId) || api.get(`/theses/${thesisId}`));
    if (!thesis || thesis.error) {
        UI.notify((thesis && thesis.error) || 'No se pudo consultar el expediente.', 'error');
        return;
    }

    const documents = Array.isArray(thesis.documents) ? thesis.documents : [];
    const submitted = documents.find(d => THESIS_DOC_TYPES.includes(String(d.type || '').toUpperCase()));

    if (submitted) {
        setSubmittedDocument(submitted);
        return;
    }

    // Expediente antiguo sin documento: se permite (excepcionalmente) subirlo.
    setSubmittedDocument(null);
    UI.notify('Este expediente no tiene el PDF enviado por el estudiante. '
        + 'Puede subirlo manualmente de forma excepcional.', 'warning');
}

/** Tipos de documento que representan la tesis enviada por el estudiante. */
const THESIS_DOC_TYPES = ['PDF_TESIS', 'WORD_TESIS'];

/** Descarga el documento que el estudiante envió en su solicitud. */
async function downloadSubmittedDocument(thesisId) {
    if (!thesisId) {
        UI.notify('Seleccione primero una solicitud.', 'error');
        return;
    }

    const thesis = await (window.services?.theses?.get(thesisId) || api.get(`/theses/${thesisId}`));
    if (!thesis || thesis.error) {
        UI.notify((thesis && thesis.error) || 'No se pudo consultar el expediente.', 'error');
        return;
    }

    const documents = Array.isArray(thesis.documents) ? thesis.documents : [];
    const submitted = documents.find(d => THESIS_DOC_TYPES.includes(String(d.type || '').toUpperCase()));

    if (!submitted) {
        UI.notify('Este expediente no tiene el documento enviado por el estudiante.', 'error');
        return;
    }

    downloadThesisDocument(submitted.id, submitted.file_name);
}

async function handleUploadSubmit(event) {
    event.preventDefault();

    const button = document.getElementById('uploadSubmitBtn');
    const title = document.getElementById('thesisTitle')?.value.trim();
    const studentCode = document.getElementById('studentCode')?.value.trim();
    const advisor = document.getElementById('advisorName')?.value.trim();
    const expediente = document.getElementById('expedienteCode')?.value.trim();
    const fileInput = document.getElementById('officialPdfInput');

    if (!title || !studentCode) {
        UI.notify('Complete el título y el código del estudiante.', 'error');
        return;
    }

    const existingId = document.getElementById('thesisId')?.value || null;
    const documentBox = document.getElementById('studentDocumentBox');
    const hasSubmittedDoc = existingId && documentBox && !documentBox.classList.contains('hidden');

    if (!hasSubmittedDoc) {
        if (!advisor) {
            UI.notify('Indique el docente asesor designado.', 'error');
            return;
        }
        if (!fileInput || !fileInput.files.length) {
            UI.notify('Cargue el documento oficial en formato PDF.', 'error');
            return;
        }
        if (!/\.pdf$/i.test(fileInput.files[0].name)) {
            UI.notify('El documento oficial debe ser un archivo PDF.', 'error');
            return;
        }
    }

    UI.setLoading(button, true, 'Guardando…');

    let thesisId = existingId;

    if (existingId) {
        const updated = await (window.services?.theses?.update(existingId, {
            title, advisor_name: advisor, expediente_code: expediente
        }));
        if (updated && updated.error) {
            UI.setLoading(button, false);
            UI.notify(`No se pudo actualizar el expediente: ${updated.error}`, 'error');
            return;
        }
        thesisId = existingId;
    } else {
        const created = await (window.services?.theses?.create({
            title, student_code: studentCode, advisor_name: advisor, expediente_code: expediente
        }));
        if (created && created.error) {
            UI.setLoading(button, false);
            UI.notify(`No se pudo registrar el expediente: ${created.error}`, 'error');
            return;
        }
        thesisId = created.id;
    }

    // El documento ya lo envió el estudiante: no se sube de nuevo.
    if (hasSubmittedDoc) {
        UI.setLoading(button, false);
        UI.notify('Expediente validado. El documento ya había sido enviado por el estudiante.', 'success');
        setTimeout(() => {
            window.location.href = `asignacion-jurado.php?id=${thesisId}`;
        }, 900);
        return;
    }

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    formData.append('thesis_id', thesisId);
    formData.append('name', fileInput.files[0].name);
    formData.append('type', getDocumentTypeFromFile(fileInput.files[0].name));

    const uploaded = await api.request('/documents/upload', { method: 'POST', body: formData });

    UI.setLoading(button, false);

    if (uploaded && uploaded.error) {
        UI.notify(`El expediente se registró, pero el documento no se guardó: ${uploaded.error}`, 'error');
        return;
    }

    UI.notify('Expediente registrado correctamente con su documento oficial.', 'success');

    const goToJury = window.confirm(
        'Expediente registrado correctamente.\n\n' +
        '¿Desea pasar ahora a la ASIGNACIÓN DE JURADOS para iniciar el cómputo de los 15 días hábiles?'
    );
    setTimeout(() => {
        window.location.href = goToJury
            ? `asignacion-jurado.php?id=${thesisId}`
            : 'expedientes.php';
    }, 900);
}

function resetForm() {
    const form = document.getElementById('uploadThesisForm');
    if (form) form.reset();

    const thesisId = document.getElementById('thesisId');
    if (thesisId) thesisId.value = '';

    const dropZone = document.getElementById('secretaryDropZone');
    if (dropZone) dropZone.classList.remove('is-filled');

    document.getElementById('secretaryFileName')?.classList.add('hidden');
    setSubmittedDocument(null);
}

/* ===================================================================== */
/* Utilidades locales                                                    */
/* ===================================================================== */

/** Abre o descarga un documento del expediente enviando el token JWT. El endpoint exige autenticación. */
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

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    body.innerHTML = '<p class="text-muted text-center" style="padding:1rem"><span class="spinner"></span> Cargando expediente…</p>';

    const thesis = await api.get(`/theses/${id}`);
    if (!thesis || thesis.error || !thesis.title) {
        body.innerHTML = `<p class="text-danger">No se pudo cargar el expediente.</p>`;
        return;
    }

    if (kind === 'formal') {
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
                    <p style="font-size:.8rem">Revisión formal actual:
                        <strong>${UI.escapeHTML(status)}</strong></p>
                    ${thesis.formal_review_note
                        ? `<p style="font-size:.8rem">Observación: ${UI.escapeHTML(thesis.formal_review_note)}</p>` : ''}
                </div>
            </div>
            <p class="text-muted" style="font-size:.8rem">
                Verifique legibilidad, recibo de pago y carta del asesor. Si falta algo,
                devuelva el expediente indicando el motivo antes de asignar jurado.
            </p>
            <div class="field">
                <label for="secFormalReason" class="label">Motivo (obligatorio al devolver)</label>
                <textarea id="secFormalReason" class="textarea" rows="3"
                          placeholder="Ej: falta la carta de aceptación del asesor"></textarea>
            </div>
            <div class="row gap-2 row-wrap">
                <button type="button" class="btn btn-primary" onclick="submitFormalReview('${encodeURIComponent(id)}','approve')">
                    <i data-lucide="check-circle-2" width="15" height="15"></i><span>Aprobar requisitos</span>
                </button>
                <button type="button" class="btn btn-danger" onclick="submitFormalReview('${encodeURIComponent(id)}','return')">
                    <i data-lucide="undo-2" width="15" height="15"></i><span>Devolver al tesista</span>
                </button>
            </div>`;
    } else {
        title.textContent = 'Programar sustentación y cerrar expediente';
        body.innerHTML = `
            <div class="alert alert-info">
                <i data-lucide="award" width="16" height="16"></i>
                <div style="width:100%">
                    <p class="font-bold">${UI.escapeHTML(thesis.title)}</p>
                    <p class="text-muted" style="font-size:.8rem">
                        Estado: ${UI.escapeHTML(thesis.status || '')} ·
                        Fecha actual: ${UI.escapeHTML(thesis.defense_date || 'sin programar')}
                    </p>
                </div>
            </div>
            <div class="field">
                <label for="secDefenseDate" class="label">Fecha y hora *</label>
                <input type="datetime-local" id="secDefenseDate" class="input"
                       value="${UI.escapeAttr((thesis.defense_date || '').replace(' ', 'T').slice(0, 16))}">
            </div>
            <div class="field">
                <label for="secDefenseModality" class="label">Modalidad</label>
                <select id="secDefenseModality" class="select">
                    <option value="PRESENCIAL" ${(thesis.defense_modality || 'PRESENCIAL') === 'PRESENCIAL' ? 'selected' : ''}>Presencial</option>
                    <option value="ZOOM" ${thesis.defense_modality === 'ZOOM' ? 'selected' : ''}>Zoom</option>
                    <option value="TEAMS" ${thesis.defense_modality === 'TEAMS' ? 'selected' : ''}>Teams</option>
                </select>
            </div>
            <div class="field">
                <label for="secDefenseLocation" class="label">Aula o enlace</label>
                <input type="text" id="secDefenseLocation" class="input"
                       placeholder="Auditorio de Posgrado o https://…"
                       value="${UI.escapeAttr(thesis.defense_location || '')}">
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="field">
                    <label for="secDefenseResult" class="label">Resultado del acta</label>
                    <select id="secDefenseResult" class="select">
                        <option value="UNANIMIDAD">Aprobado por unanimidad</option>
                        <option value="MAYORIA">Aprobado por mayoría</option>
                        <option value="DESAPROBADO">Desaprobado</option>
                    </select>
                </div>
                <div class="field">
                    <label for="secDefenseScore" class="label">Nota (opcional)</label>
                    <input type="number" id="secDefenseScore" class="input" step="0.01" min="0" max="20">
                </div>
            </div>
            <div class="row gap-2 row-wrap">
                <button type="button" class="btn btn-primary" onclick="submitSustentacion('${encodeURIComponent(id)}','schedule')">
                    <i data-lucide="calendar-check" width="15" height="15"></i><span>Programar</span>
                </button>
                <button type="button" class="btn btn-outline" onclick="submitSustentacion('${encodeURIComponent(id)}','act')">
                    <i data-lucide="file-signature" width="15" height="15"></i><span>Registrar acta</span>
                </button>
                <button type="button" class="btn btn-outline" onclick="submitSustentacion('${encodeURIComponent(id)}','deposit')">
                    <i data-lucide="archive" width="15" height="15"></i><span>Depósito final</span>
                </button>
            </div>`;
    }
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
    loadExpedientes();
}

async function submitSustentacion(id, action) {
    let res;
    if (action === 'schedule') {
        const date = (document.getElementById('secDefenseDate')?.value || '').trim();
        if (!date) { UI.notify('Seleccione la fecha y hora de sustentación.', 'error'); return; }
        res = await api.post(`/theses/${id}/schedule-defense`, {
            defense_date: date.length === 16 ? date + ':00' : date,
            modality: document.getElementById('secDefenseModality')?.value || 'PRESENCIAL',
            location: document.getElementById('secDefenseLocation')?.value.trim() || 'Auditorio de Posgrado - Facultad de Psicología',
        });
    } else if (action === 'act') {
        res = await api.post(`/theses/${id}/defense-act`, {
            result: document.getElementById('secDefenseResult')?.value || 'UNANIMIDAD',
            score: document.getElementById('secDefenseScore')?.value || null,
        });
    } else {
        res = await api.post(`/theses/${id}/repository`, {});
    }
    if (res && res.error) { UI.notify(res.error, 'error'); return; }
    UI.notify(res.message || 'Operación registrada', 'success');
    closeSecActionModal();
    loadExpedientes();
}

function rowMessage(message, tone, colspan, loading) {
    const color = tone === 'danger' ? 'var(--c-red-600)' : 'var(--c-slate-400)';
    const spinner = loading ? '<span class="spinner"></span> ' : '';
    return `<tr><td colspan="${colspan || 5}" class="text-center"
                style="padding:2.5rem;color:${color}">${spinner}${UI.escapeHTML(message)}</td></tr>`;
}
