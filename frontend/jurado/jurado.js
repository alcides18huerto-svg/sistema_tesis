/**
 * Módulo Jurado — Bandeja, detalle y dictamen de evaluación.
 * ----------------------------------------------------------
 * Cada página comparte el mismo módulo; la vista se detecta por la presencia
 * de sus elementos raíz. Toda la presentación delegada en UI (js/ui.js).
 *
 * Depende de: js/api.js, js/ui.js, js/auth.js, js/document-viewer.js (detalle).
 */
'use strict';

/** Estado local de la bandeja (usado por el buscador y el filtro). */
const JuryState = { theses: [], filtered: [] };

document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Detección de vista
    if (document.getElementById('juradoThesesList')) initJuryList();
    if (document.getElementById('thesisTitle'))       loadThesisDetail();
    if (document.getElementById('evalExpId'))         initEvaluationView();
    if (document.getElementById('aiReviewBtn'))       initAiReview();
});

/* ===================================================================== */
/* Bandeja de entrada                                                    */
/* ===================================================================== */

function initJuryList() {
    loadAssignedTheses();

    const search = document.getElementById('searchInput');
    const filter = document.getElementById('statusFilter');
    if (search) search.addEventListener('input', applyJuryFilters);
    if (filter) filter.addEventListener('change', applyJuryFilters);
}

async function loadAssignedTheses() {
    const tbody = document.getElementById('juradoThesesList');
    if (!tbody) return;

    const data = await api.get('/theses/');

    if (!Array.isArray(data)) {
        tbody.innerHTML = renderRowMessage('No se pudieron cargar los expedientes.', 'danger');
        UI.notify('No se pudieron cargar los expedientes asignados.', 'error');
        return;
    }

    JuryState.theses = data;
    updateJuryKpis();
    applyJuryFilters();
}

/** Aplica el texto de búsqueda y el filtro de estado sobre la lista. */
function applyJuryFilters() {
    const term   = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const status = document.getElementById('statusFilter')?.value || '';

    JuryState.filtered = JuryState.theses.filter(t => {
        const matchesTerm = !term
            || String(t.author || '').toLowerCase().includes(term)
            || String(t.title  || '').toLowerCase().includes(term);
        const matchesStatus = !status || (t.status || 'EN_REVISION') === status;
        return matchesTerm && matchesStatus;
    });

    renderThesesTable(JuryState.filtered);
}

function renderThesesTable(list) {
    const tbody = document.getElementById('juradoThesesList');
    const count = document.getElementById('juradoCount');
    if (!tbody) return;

    if (count) count.textContent = list.length;

    if (!list.length) {
        const hasFilters = JuryState.theses.length > 0;
        tbody.innerHTML = renderRowMessage(
            hasFilters ? 'Ningún expediente coincide con los filtros aplicados.'
                       : 'No tiene expedientes pendientes de evaluación.'
        );
        return;
    }

    tbody.innerHTML = list.map(t => {
        const light  = UI.normalizeTrafficLight(t.traffic_light);
        const dl     = UI.deadlineState(light.remaining_days, 15);
        const code   = UI.expedientCode(t.id);
        const evalDone = ['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(t.my_evaluation_status);

        return `
        <tr>
            <td>
                <div class="row gap-2">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(t.author))}</div>
                    <div class="min-w-0">
                        <p class="font-semibold truncate" style="color:var(--c-slate-900)">
                            ${UI.escapeHTML(t.author || 'Tesista registrado')}
                        </p>
                        <p class="text-muted" style="font-size:.6875rem">${UI.escapeHTML(code)}</p>
                    </div>
                </div>
            </td>
            <td class="cell-title">
                <span class="truncate" style="display:block;max-width:22rem;font-weight:500;color:var(--c-slate-700)"
                      title="${UI.escapeAttr(t.title)}">
                    ${UI.escapeHTML(t.title || 'Sin título registrado')}
                </span>
            </td>
            <td>${evalDone ? UI.statusBadge('REVISADO') : UI.statusBadge(t.status)}</td>
            <td>
                <div class="deadline-cell">
                    <span class="badge ${dl.badge}">
                        <i data-lucide="clock"></i> ${UI.escapeHTML(dl.label)}
                    </span>
                    <div class="progress is-${dl.tone}"><span style="width:${dl.progress}%"></span></div>
                </div>
            </td>
            <td class="col-actions">
                <button type="button" onclick="openAiModalForThesis('${encodeURIComponent(t.id)}', '${UI.escapeAttr(t.title || '')}', '${UI.escapeAttr(t.author || '')}')"
                        class="btn btn-outline btn-sm !text-indigo-600 !border-indigo-200 hover:!bg-indigo-50 font-medium"
                        title="Revisar estructura y predicción con IA">
                    <i data-lucide="sparkles" width="14" height="14"></i>
                    <span>Revisar con IA</span>
                </button>
                <a href="detalle.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="14" height="14"></i>
                    <span>Detalle</span>
                </a>
                ${evalDone
                    ? `<a href="evaluacion.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm">
                         <i data-lucide="file-text" width="14" height="14"></i>
                         <span>Detalles</span>
                       </a>`
                    : `<a href="evaluacion.php?id=${encodeURIComponent(t.id)}" class="btn btn-primary btn-sm">
                         <i data-lucide="edit-3" width="14" height="14"></i>
                         <span>Evaluar</span>
                       </a>`}
            </td>
        </tr>`;
    }).join('');

    UI.refreshIcons();
}

function updateJuryKpis() {
    const total = JuryState.theses.length;
    const atRisk = JuryState.theses.filter(t => {
        const days = UI.normalizeTrafficLight(t.traffic_light).remaining_days;
        return days !== null && days <= 5;
    }).length;

    const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    set('kpiTotal', total);
    set('kpiOk', total - atRisk);
    set('kpiRisk', atRisk);
}

/** Fila de tabla con un único mensaje centrado. */
function renderRowMessage(message, tone) {
    const color = tone === 'danger' ? 'var(--c-red-600)' : 'var(--c-slate-400)';
    return `<tr><td colspan="5" class="text-center" style="padding:2.5rem;color:${color}">
                ${UI.escapeHTML(message)}
            </td></tr>`;
}

/* ===================================================================== */
/* Detalle del expediente                                                */
/* ===================================================================== */

async function loadThesisDetail() {
    const id = new URLSearchParams(window.location.search).get('id');

    if (!id) {
        setText('thesisTitle', 'Expediente no seleccionado');
        const list = document.getElementById('juriesList');
        if (list) list.innerHTML = `<li class="text-center" style="color:var(--c-red-600);font-size:.75rem">
                                        Seleccione un expediente desde la bandeja.</li>`;
        return;
    }

    const thesis = await api.get(`/theses/${id}`);

    if (!thesis || thesis.error || !thesis.title) {
        setText('thesisTitle', 'No se pudo cargar el expediente');
        UI.notify('No se pudo cargar el expediente solicitado.', 'error');
        return;
    }

    renderThesisHeader(thesis);
    renderThesisMeta(thesis);
    renderJuries(thesis.juries || []);
    await renderThesisDocument(thesis);

    UI.refreshIcons();
}

function renderThesisHeader(t) {
    setText('thesisTitle', t.title || 'Detalle del expediente');
    setText('thesisExpId', UI.expedientCode(t.id));
    setText('thesisAuthorName', t.author || 'No disponible');
    setText('thesisStudentCode', t.student_code || 'No disponible');

    ['evalLinkHeader', 'evalLinkBtn'].forEach(elId => {
        const el = document.getElementById(elId);
        if (el) el.href = `evaluacion.php?id=${encodeURIComponent(t.id)}`;
    });
}

function renderThesisMeta(t) {
    const badge = document.getElementById('thesisStatusBadge');
    if (badge) badge.innerHTML = UI.statusBadge(t.status);

    setText('thesisSubmissionDate', UI.formatDateTime(t.submission_date));

    // Plazo restante (15 días hábiles normativos)
    const light = UI.normalizeTrafficLight(t.traffic_light);
    const dl = UI.deadlineState(light.remaining_days, 15);

    setText('thesisDeadlineText', dl.label);

    const bar = document.getElementById('thesisDeadlineBar');
    if (bar) {
        bar.className = `progress is-${dl.tone}`;
        const fill = bar.querySelector('span');
        if (fill) fill.style.width = `${dl.progress}%`;
    }
}

function renderJuries(juries) {
    const list = document.getElementById('juriesList');
    if (!list) return;

    if (!juries.length) {
        list.innerHTML = `<li class="text-muted text-center" style="font-size:.75rem;padding:.75rem">
                            No se registró jurado para este expediente.</li>`;
        return;
    }

    list.innerHTML = juries.map(j => {
        const status = j.evaluation_status || 'PENDIENTE';
        const tone = {
            APROBADO: 'badge-success',
            RECHAZADO: 'badge-danger',
            OBSERVADO: 'badge-warning'
        }[status] || 'badge-neutral';

        return `
        <li class="list-item">
            <div class="row gap-2 min-w-0">
                <i data-lucide="user-check" width="16" height="16" style="color:var(--c-slate-500);flex-shrink:0"></i>
                <div class="min-w-0">
                    <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                        ${UI.escapeHTML(j.teacher_name || 'Docente')}
                    </p>
                    <span class="text-muted" style="font-size:.6875rem">${UI.escapeHTML(j.role || 'Jurado')}</span>
                </div>
            </div>
            <span class="badge ${tone} shrink-0">${UI.escapeHTML(status)}</span>
        </li>`;
    }).join('');
}

/** Prepara el visor (inline + descarga) y renderiza el contenido del documento. */
async function renderThesisDocument(t) {
    const doc = (t.documents && t.documents.length) ? t.documents[0] : null;

    const placeholder = document.getElementById('docPlaceholder');
    const viewer      = document.getElementById('docViewer');

    if (!doc) {
        setText('docFileNameHeader', 'Sin documento registrado');
        if (placeholder) placeholder.classList.remove('hidden');
        if (viewer) viewer.classList.add('hidden');
        return;
    }

    setText('docFileNameHeader', doc.file_name || 'Documento adjunto');

    if (placeholder) placeholder.classList.add('hidden');
    if (viewer) {
        viewer.classList.remove('hidden');
        viewer.classList.add('flex', 'flex-col');
    }

    await Promise.all([
        prepareDocumentLink('docOpenLink', doc.id, false),
        prepareDocumentLink('docDownloadLink', doc.id, true)
    ]);

    if (viewer && typeof renderDocumentContent === 'function') {
        viewer.innerHTML = '';
        await renderDocumentContent(viewer, doc);
    }
}

/** Crea un object URL autenticado para abrir o descargar el documento. */
async function prepareDocumentLink(elementId, documentId, asDownload) {
    const el = document.getElementById(elementId);
    if (!el) return;

let token = (typeof getCachedToken === 'function') ? getCachedToken() : null;
    if (!token && typeof getApiToken === 'function') token = await getApiToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const suffix  = asDownload ? '?download=1' : '';

    try {
        const res = await fetch(`${API_BASE_URL}/documents/file/${documentId}${suffix}`, { headers });
        if (!res.ok) return;

        el.href = URL.createObjectURL(await res.blob());
        el.classList.remove('is-disabled');
    } catch (err) {
        console.error(`[Jurado] No se pudo preparar el enlace ${elementId}:`, err);
        UI.notify('No se pudo preparar el documento para visualización.', 'error');
    }
}

/* ===================================================================== */
/* Evaluación: datos + observaciones                                     */
/* ===================================================================== */

/** Estado de la vista de evaluación. */
const EvaluationState = { thesisId: null, evaluation: null };

async function initEvaluationView() {
    const id = new URLSearchParams(window.location.search).get('id');

    if (!id) {
        UI.notify('Seleccione un expediente para evaluar.', 'error');
        return;
    }
    EvaluationState.thesisId = id;

    const thesis = await api.get(`/theses/${id}`);
    if (thesis && !thesis.error) {
        setText('evalExpId', UI.expedientCode(thesis.id));
        setText('evalAuthorName', thesis.author || 'No disponible');

        const docLink = document.getElementById('evalDocLink');
        if (docLink) docLink.href = `detalle.php?id=${encodeURIComponent(thesis.id)}`;
    }

    await resolvePendingEvaluation(id);

    document.getElementById('addObsBtn')?.addEventListener('click', addObservation);
    document.getElementById('obsInput')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); addObservation(); }
    });
    document.getElementById('btnSubmitEval')?.addEventListener('click', submitDictamen);

    UI.refreshIcons();
}

/**
 * Obtiene la evaluación DEL DOCENTE AUTENTICADO para este expediente.
 * Se consulta el endpoint propio (/evaluations/my/...) en lugar de tomar
 * cualquier evaluación pendiente de la tesis: varios jurados pueden tener
 * evaluaciones simultáneas y sólo una pertenece al usuario en sesión.
 */
async function resolvePendingEvaluation(thesisId) {
    const evaluation = await api.get(`/evaluations/my/thesis/${thesisId}`);

    if (!evaluation || evaluation.error || !evaluation.id) {
        const message = (evaluation && evaluation.error)
            ? evaluation.error
            : 'No existe una evaluación asignada a su usuario para este expediente.';
        UI.notify(message, 'error');
        disableEvaluationForm(true);
        return;
    }

    // Criterio de cierre: la evaluación tiene fecha de finalización.
    // OJO: 'OBSERVADO' es también el estado intermedio que adopta la evaluación
    // al registrar una observación, por lo que NO indica dictamen finalizado.
    const isClosed = !!evaluation.completed_date
        || evaluation.status === 'APROBADO'
        || evaluation.status === 'RECHAZADO';

    EvaluationState.evaluation = evaluation;
    await loadObservations(evaluation.id);
    rotateObservationInput(evaluation.status);

    if (isClosed) {
        UI.notify('Esta evaluación ya fue dictaminada y no admite cambios.', 'info');
        disableEvaluationForm(true);
        markCurrentDictamen(evaluation.status);
        return;
    }

    markCurrentDictamen(evaluation.status);
}

/** Preselecciona el radio que corresponde al estado actual de la evaluación. */
function markCurrentDictamen(status) {
    if (status == null) return;
    if (!['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(status)) return;
    const radio = document.querySelector(`input[name="result"][value="${status}"]`);
    if (radio) radio.checked = true;
}

/**
 * Ajusta la preselección del dictamen según haya o no observaciones:
 * con observaciones registradas lo coherente es partir de "OBSERVADO".
 */
function rotateObservationInput(status) {
    const list = document.getElementById('obsList');
    const hasObservations = !!list && list.children.length > 0;
    if (!hasObservations) return;
    if (status === 'APROBADO' || status === 'RECHAZADO') return;
    markCurrentDictamen('OBSERVADO');
}

function disableEvaluationForm(disabled) {
    const button = document.getElementById('btnSubmitEval');
    if (button) button.disabled = disabled;
    const add = document.getElementById('addObsBtn');
    if (add) add.disabled = disabled;
}

/** Carga las observaciones ya registradas en el backend. */
async function loadObservations(evaluationId) {
    const data = await api.get(`/observations/evaluation/${evaluationId}`);
    const list = document.getElementById('obsList');
    if (!list) return;

    list.innerHTML = '';

    if (Array.isArray(data)) {
        data.forEach(obs => list.appendChild(createObservationNode(obs.description, obs.page_number, obs.id)));
    }

    refreshObservationsState();
    UI.refreshIcons();
}

/** Registra una observación en el backend y la pinta en la lista. */
async function addObservation() {
    const input = document.getElementById('obsInput');
    const pageInput = document.getElementById('obsPage');
    const button = document.getElementById('addObsBtn');

    const description = (input?.value || '').trim();
    if (!description) {
        UI.notify('Escriba la descripción de la observación.', 'error');
        input?.focus();
        return;
    }

    if (!EvaluationState.evaluation) {
        UI.notify('No hay una evaluación activa para registrar observaciones.', 'error');
        return;
    }

    const pageNumber = pageInput && pageInput.value ? Number(pageInput.value) : null;

    UI.setLoading(button, true, 'Guardando…');

    const response = await api.post(
        `/evaluations/${EvaluationState.evaluation.id}/observations`,
        { description, page_number: pageNumber }
    );

    UI.setLoading(button, false);

    if (response && response.error) {
        UI.notify(`No se pudo registrar la observación: ${response.error}`, 'error');
        return;
    }

    const list = document.getElementById('obsList');
    list?.appendChild(createObservationNode(description, pageNumber, response.observation_id));

    if (input) input.value = '';
    if (pageInput) pageInput.value = '';

    refreshObservationsState();
    UI.refreshIcons();
    UI.notify('Observación registrada correctamente.', 'success');
}

/** Nodo de lista para una observación (nueva o existente). */
function createObservationNode(description, pageNumber, id) {
    const li = document.createElement('li');
    li.className = 'list-item';
    if (id) li.dataset.observationId = id;

    const page = (pageNumber !== null && pageNumber !== undefined && pageNumber !== '')
        ? `Página ${pageNumber}`
        : 'Sin página especificada';

    li.innerHTML = `
        <div class="row items-start gap-3 min-w-0">
            <span class="list-index">•</span>
            <div class="min-w-0">
                <p class="text-xs font-semibold" style="color:var(--c-slate-800);overflow-wrap:anywhere">
                    ${UI.escapeHTML(description)}
                </p>
                <span class="text-muted" style="font-size:.6875rem">${UI.escapeHTML(page)}</span>
            </div>
        </div>
        <button type="button" class="btn btn-ghost btn-icon btn-ghost-danger obs-remove shrink-0" title="Quitar de la lista">
            <i data-lucide="trash-2" width="15" height="15"></i>
        </button>`;

    li.querySelector('.obs-remove')?.addEventListener('click', () => {
        li.remove();
        refreshObservationsState();
    });

    return li;
}

/** Alterna el estado vacío y el contador de observaciones. */
function refreshObservationsState() {
    const list = document.getElementById('obsList');
    const empty = document.getElementById('obsEmptyState');
    const counter = document.getElementById('obsCount');
    if (!list || !empty) return;

    const hasItems = list.children.length > 0;
    empty.classList.toggle('hidden', hasItems);
    empty.classList.toggle('flex', !hasItems);

    if (counter) counter.textContent = list.children.length;
}

/* ===================================================================== */
/* Envío del dictamen                                                    */
/* ===================================================================== */

async function submitDictamen() {
    const selected = document.querySelector('input[name="result"]:checked');
    if (!selected) {
        UI.notify('Seleccione un resultado para el dictamen.', 'error');
        return;
    }

    if (!EvaluationState.evaluation) {
        UI.notify('No hay una evaluación pendiente para este expediente.', 'error');
        return;
    }

    const result = selected.value;
    const confirmed = window.confirm(
        `¿Confirma registrar el dictamen como "${result}"?\nEsta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    const button = document.getElementById('btnSubmitEval');
    UI.setLoading(button, true, 'Enviando dictamen…');

    const response = await api.post(
        `/evaluations/${EvaluationState.evaluation.id}/complete`,
        { result }
    );

    UI.setLoading(button, false);

    if (response && response.error) {
        UI.notify(`No se pudo registrar el dictamen: ${response.error}`, 'error');
        return;
    }

    UI.notify(`Dictamen "${result}" registrado exitosamente.`, 'success');

    // Vuelve a la bandeja mostrando el resultado antes de redirigir.
    disableEvaluationForm(true);
    setTimeout(() => { window.location.href = 'listado.php'; }, 1200);
}

/* ===================================================================== */
/* Revisión con IA (sugerencia para el jurado / docente)                 */
/* ===================================================================== */

function initAiReview() {
    const btn = document.getElementById('aiReviewBtn');
    if (btn) {
        btn.addEventListener('click', runAiReview);
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('review_ia') === '1' && params.get('id')) {
        setTimeout(runAiReview, 350);
    }
}

window.openAiModalForThesis = async function(thesisId, thesisTitle, authorName) {
    const modal = document.getElementById('aiReviewModal');
    const modalTitle = document.getElementById('aiModalTitle');
    const modalSubtitle = document.getElementById('aiModalSubtitle');
    const modalBody = document.getElementById('aiModalBody');
    const footerActions = document.getElementById('aiModalFooterActions');

    if (!modal || !modalBody) {
        window.location.href = `detalle.php?id=${encodeURIComponent(thesisId)}&review_ia=1`;
        return;
    }

    modal.classList.remove('hidden');
    if (modalTitle) {
        const cleanTitle = thesisTitle ? `"${thesisTitle.length > 50 ? thesisTitle.slice(0, 50) + '…' : thesisTitle}"` : 'Expediente';
        modalTitle.textContent = `Revisión con IA: ${cleanTitle}`;
    }
    if (modalSubtitle) {
        modalSubtitle.textContent = `Tesista: ${authorName || 'No especificado'} · Análisis de estructura, similitud y predicción`;
    }

    modalBody.innerHTML = `
        <div class="empty-state py-12 flex flex-col items-center justify-center text-center">
            <span class="spinner w-8 h-8 !border-indigo-200 !border-t-indigo-600 mb-4"></span>
            <p class="font-bold text-slate-800 text-sm">Analizando expediente con Inteligencia Artificial…</p>
            <p class="text-xs text-slate-500 mt-1 max-w-md">Extrayendo texto del documento, validando secciones obligatorias, calculando similitud semántica contra el corpus y estimando probabilidad de aprobación.</p>
        </div>`;

    if (footerActions) {
        footerActions.innerHTML = `
            <a href="detalle.php?id=${encodeURIComponent(thesisId)}" class="btn btn-outline btn-sm">
                <i data-lucide="eye" width="14" height="14"></i>
                <span>Ver expediente</span>
            </a>
            <a href="evaluacion.php?id=${encodeURIComponent(thesisId)}" class="btn btn-primary btn-sm">
                <i data-lucide="edit-3" width="14" height="14"></i>
                <span>Evaluar</span>
            </a>
            <button type="button" class="btn btn-outline btn-sm" onclick="closeAiModal()">Cerrar</button>`;
    }
    UI.refreshIcons();

    try {
        const report = await api.post(`/ai/review/${encodeURIComponent(thesisId)}`, {});
        if (!report || report.error) {
            modalBody.innerHTML = `
                <div class="alert alert-danger">
                    <i data-lucide="alert-circle" width="18" height="18"></i>
                    <div>
                        <p class="font-bold">No se pudo completar la revisión con IA</p>
                        <p class="text-xs mt-0.5">${UI.escapeHTML(report?.error || 'El servidor no devolvió una respuesta válida.')}</p>
                    </div>
                </div>`;
            UI.refreshIcons();
            return;
        }

        modalBody.innerHTML = renderAiReview(report);
        UI.refreshIcons();

    } catch (err) {
        modalBody.innerHTML = `
            <div class="alert alert-danger">
                <i data-lucide="alert-circle" width="18" height="18"></i>
                <p>Error de conexión al ejecutar la revisión con IA: ${UI.escapeHTML(err.message)}</p>
            </div>`;
        UI.refreshIcons();
    }
};

window.closeAiModal = function() {
    const modal = document.getElementById('aiReviewModal');
    if (modal) modal.classList.add('hidden');
};

async function runAiReview() {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
        UI.notify('Seleccione un expediente para revisar con IA.', 'error');
        return;
    }

    const btn     = document.getElementById('aiReviewBtn');
    const panel   = document.getElementById('aiReviewPanel');
    const results = document.getElementById('aiReviewResults');
    if (!results) return;

    if (panel) panel.classList.remove('hidden');
    if (btn) UI.setLoading(btn, true, 'Analizando…');
    results.innerHTML = `
        <div class="empty-state" style="padding:2rem">
            <span class="spinner"></span>
            <p class="empty-hint">Analizando el expediente con IA…</p>
        </div>`;
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    const report = await api.post(`/ai/review/${encodeURIComponent(id)}`, {});

    if (btn) UI.setLoading(btn, false);

    if (!report || report.error) {
        results.innerHTML = `
            <div class="alert alert-danger">
                <i data-lucide="alert-circle" width="16" height="16"></i>
                <p>${UI.escapeHTML((report && report.error) || 'No se pudo ejecutar la revisión con IA.')}</p>
            </div>`;
        UI.refreshIcons();
        UI.notify('No se pudo ejecutar la revisión con IA.', 'error');
        return;
    }

    results.innerHTML = renderAiReview(report);
    UI.refreshIcons();
}

/** Renderiza el reporte de revisión con IA (todo el contenido se escapa). */
function renderAiReview(r) {
    const warnings = (r.warnings || []).map(w => `
        <div class="alert alert-warning">
            <i data-lucide="alert-triangle" width="16" height="16"></i>
            <p>${UI.escapeHTML(w)}</p>
        </div>`).join('');

    // Estructura académica
    let structure = '<p class="text-muted" style="font-size:.8125rem">No se pudo evaluar la estructura.</p>';
    if (r.structure) {
        const pct = r.structure.completeness_pct;
        const tone = pct >= 85 ? 'is-success' : pct >= 50 ? 'is-warning' : 'is-danger';
        structure = `
            <div class="row-between" style="margin-bottom:.5rem">
                <span class="text-muted" style="font-size:.75rem">
                    ${r.structure.found} de ${r.structure.total} secciones
                </span>
                <span class="badge ${pct >= 85 ? 'badge-success' : pct >= 50 ? 'badge-warning' : 'badge-danger'}">
                    ${pct}%
                </span>
            </div>
            <div class="progress ${tone}" style="margin-bottom:.75rem">
                <span style="width:${pct}%"></span>
            </div>
            <ul class="stack-xs">` +
            r.structure.sections.map(s => `
                <li class="row-between" style="font-size:.8125rem">
                    <span class="row gap-2">
                        <i data-lucide="${s.present ? 'check-circle-2' : 'x-circle'}"
                           width="14" height="14"
                           style="color:${s.present ? 'var(--c-emerald-500, #10b981)' : 'var(--c-red-600, #dc2626)'}"></i>
                        ${UI.escapeHTML(s.label)}
                    </span>
                    <span class="badge ${s.present ? 'badge-success' : 'badge-danger'}">
                        ${s.present ? UI.escapeHTML(s.via === 'encabezado' ? 'Encontrada' : 'Mencionada') : 'Faltante'}
                    </span>
                </li>`).join('') +
            '</ul>';
    }

    // Similitud
    const sim = r.similarity || { matches: [], max_percent: 0, label: 'Baja' };
    const simTone = sim.label === 'Alta' ? 'badge-danger'
                  : sim.label === 'Media' ? 'badge-warning' : 'badge-success';
    const matches = (sim.matches || []).filter(m => m.similarity_percent > 0).map(m => `
        <li class="row-between" style="font-size:.8125rem">
            <span class="truncate" style="max-width:16rem" title="${UI.escapeAttr(m.title)}">
                ${UI.escapeHTML(m.title)}
            </span>
            <span class="row gap-2 shrink-0">
                <span class="text-muted" style="font-size:.6875rem">
                    ${m.source === 'documento' ? 'documento' : 'título'}
                </span>
                <span class="badge ${m.similarity_percent >= 40 ? 'badge-danger' : m.similarity_percent >= 20 ? 'badge-warning' : 'badge-neutral'}">
                    ${m.similarity_percent}%
                </span>
            </span>
        </li>`).join('') ||
        '<li class="text-muted" style="font-size:.75rem">Sin otras tesis registradas para comparar.</li>';

    // Predicción
    const pred = r.prediction || {};
    const isGood = pred.prediction === 'PROBABLE_APROBACION';

    // Palabras clave
    const keywords = (r.keywords || []).map(k => `
        <span class="badge badge-neutral">${UI.escapeHTML(k.word)}
            <span class="text-muted">×${k.frequency}</span>
        </span>`).join('') ||
        '<span class="text-muted" style="font-size:.75rem">Sin palabras clave.</span>';

    return `
        ${warnings}
        <div class="grid grid-2" style="gap:1rem">
            <div>
                <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                    <i data-lucide="list-checks" width="15" height="15"></i>
                    Estructura académica
                </div>
                ${structure}
            </div>
            <div class="stack-sm">
                <div>
                    <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                        <i data-lucide="gauge" width="15" height="15"></i>
                        Predicción de aprobación
                    </div>
                    <div class="row gap-2" style="align-items:baseline">
                        <span class="page-title" style="font-size:1.5rem">
                            ${pred.probability_approval ?? '—'}%
                        </span>
                        <span class="badge ${isGood ? 'badge-success' : 'badge-warning'}">
                            ${UI.escapeHTML(isGood ? 'Probable aprobación' : 'Riesgo de observación')}
                        </span>
                    </div>
                    <p class="text-muted" style="font-size:.6875rem;margin-top:.25rem">
                        Observaciones registradas: ${pred.features ? pred.features.num_observations : '—'}
                        · Días transcurridos: ${pred.features ? pred.features.days_elapsed : '—'}
                    </p>
                </div>
                <div>
                    <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                        <i data-lucide="scan-search" width="15" height="15"></i>
                        Similitud con otras tesis
                    </div>
                    <div class="row gap-2" style="align-items:center">
                        <span class="badge ${simTone}">${sim.max_percent}% · ${UI.escapeHTML(sim.label)}</span>
                    </div>
                    <ul class="stack-xs" style="margin-top:.5rem">${matches}</ul>
                </div>
            </div>
        </div>
        <div style="margin-top:1rem">
            <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                <i data-lucide="tags" width="15" height="15"></i>
                Palabras clave
            </div>
            <div class="row" style="gap:.375rem;flex-wrap:wrap">${keywords}</div>
        </div>
        <p class="text-muted" style="font-size:.6875rem;margin-top:.75rem">
            Análisis automático generado el ${UI.escapeHTML(r.generated_at || '')} —
            es una sugerencia y no reemplaza la revisión del jurado.
        </p>`;
}

/* ===================================================================== */
/* Utilidades locales                                                    */
/* ===================================================================== */

function setText(elementId, value) {
    const el = document.getElementById(elementId);
    if (el) el.textContent = value;
}
