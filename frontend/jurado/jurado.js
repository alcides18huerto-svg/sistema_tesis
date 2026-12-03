/**
 * Módulo Jurado — Bandeja, detalle y dictamen de evaluación (3 etapas).
 * ---------------------------------------------------------------------
 * Soporta 3 etapas secuenciales: PROYECTO, BORRADOR, SUSTENTACION.
 * Cada página comparte el mismo módulo; la vista se detecta por la presencia
 * de sus elementos raíz. Toda la presentación delegada en UI (js/ui.js).
 *
 * Depende de: js/api.js, js/ui.js, js/auth.js, js/document-viewer.js (detalle).
 */
'use strict';

/* ===================================================================== */
/* Configuración centralizada de etapas                                  */
/* ===================================================================== */

const STAGES = {
    PROYECTO: { order: 0, label: '1. Proyecto', fullLabel: 'Proyecto de Trabajo', days: 15, mode: 'observations', icon: 'file-edit' },
    BORRADOR: { order: 1, label: '2. Borrador', fullLabel: 'Borrador de Tesis', days: 15, mode: 'observations', icon: 'book-open', duration: '18 meses' },
    SUSTENTACION: { order: 2, label: '3. Sustentación', fullLabel: 'Sustentación', days: 15, mode: 'rubric', icon: 'presentation' },
};
const STAGE_KEYS = Object.keys(STAGES);

/** Lee la etapa activa de la URL o data-stage del body. */
function getActiveStage() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('stage') || '').trim().toUpperCase();
    if (STAGES[fromUrl]) return fromUrl;
    const fromAttr = (document.body.dataset.stage || '').trim().toUpperCase();
    if (STAGES[fromAttr]) return fromAttr;
    return null; // null = no stage filter (bandeja)
}

/** Estado local de la bandeja (usado por el buscador y el filtro). */
const JuryState = { theses: [], filtered: [], juries: {}, docs: {} };

document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Detección de vista
    if (document.getElementById('juradoThesesList')) initJuryList();
    if (document.getElementById('thesisTitle')) loadThesisDetail();
    if (document.getElementById('evalStageTitle')) initEvaluationView();
    if (document.getElementById('aiReviewBtn')) initAiReview();
    document.getElementById('juriesList')?.addEventListener('click', handleJuryAssignmentResponse);
});

async function handleJuryAssignmentResponse(event) {
    const button = event.target.closest('[data-jury-response]');
    if (!button) return;
    const action = button.dataset.juryResponse;
    const juryId = Number(button.dataset.juryId);
    if (!juryId || !['accept', 'reject'].includes(action)) return;
    if (action === 'reject' && !window.confirm('¿Confirma que desea rechazar esta asignación? Secretaría recibirá una notificación.')) return;

    button.disabled = true;
    try {
        const response = await api.post(`/juries/${juryId}/${action}`, {});
        if (response?.error) throw new Error(response.error);
        UI.notify(response?.message || 'Respuesta registrada.', 'success');
        const thesisId = button.dataset.thesisId;
        const thesis = await api.get(`/theses/${thesisId}`);
        if (thesis?.error || !Array.isArray(thesis?.juries)) throw new Error(thesis?.error || 'No se pudo actualizar la lista de jurados.');
        renderJuries(thesis.juries, thesis.my_jury, thesisId);
    } catch (error) {
        UI.notify(error.message || 'No se pudo registrar la respuesta.', 'error');
        button.disabled = false;
    }
}

/* ===================================================================== */
/* Bandeja de entrada                                                    */
/* ===================================================================== */

function initJuryList() {
    loadAssignedTheses();

    const search = document.getElementById('searchInput');
    const filter = document.getElementById('statusFilter');
    const stageFilter = document.getElementById('stageFilter');
    const lineFilter = document.getElementById('lineFilter');
    if (search) search.addEventListener('input', applyJuryFilters);
    if (filter) filter.addEventListener('change', applyJuryFilters);
    if (stageFilter) stageFilter.addEventListener('change', applyJuryFilters);
    if (lineFilter) lineFilter.addEventListener('change', applyJuryFilters);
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

    // La terna se asigna una sola vez por tesista: se carga una vez y se
    // muestra igual en las 3 etapas.
    await Promise.all(data.map(async t => {
        try {
            const jury = await api.get(`/juries/thesis/${t.id}`);
            JuryState.juries[t.id] = Array.isArray(jury) ? jury : [];
        } catch (_e) {
            JuryState.juries[t.id] = [];
        }
        try {
            const docs = await api.get(`/documents/thesis/${t.id}`);
            JuryState.docs[t.id] = Array.isArray(docs) && docs.length ? docs[0] : null;
        } catch (_e) {
            JuryState.docs[t.id] = null;
        }
    }));

    updateJuryKpis();
    applyJuryFilters();
}

/** Aplica el texto de búsqueda, filtro de estado y filtro de etapa. */
function applyJuryFilters() {
    const term = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const status = document.getElementById('statusFilter')?.value || '';
    const stageF = (document.getElementById('stageFilter')?.value || '').toUpperCase();
    const lineF = (document.getElementById('lineFilter')?.value || '').toUpperCase();

    JuryState.filtered = JuryState.theses.filter(t => {
        const matchesTerm = !term
            || String(t.author || '').toLowerCase().includes(term);
        const matchesStatus = !status || (t.status || 'EN_REVISION') === status;
        const matchesStage = !stageF || (t.current_stage || 'PROYECTO') === stageF;
        const matchesLine = !lineF || (t.academic_line || 'M2.1') === lineF;
        return matchesTerm && matchesStatus && matchesStage && matchesLine;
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
        const dl = UI.reviewDeadlineInfo(t);
        const code = UI.expedientCode(t.id);
        const evalDone = ['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(t.my_evaluation_status);
        const stageBadge = renderStageBadge(t.current_stage);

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
                        ${window.Academico ? window.Academico.badgeHtml(t, t.current_stage, true) : ''}
                    </div>
                </div>
            </td>
            <td>${stageBadge}</td>
            <td>${evalDone ? UI.statusBadge('REVISADO') : UI.statusBadge(t.stage_status || t.status)}</td>
            <td>
                <div class="deadline-cell">
                    <span class="badge ${dl.badge}">
                        <i data-lucide="clock"></i> ${UI.escapeHTML(dl.label)}
                    </span>
                    ${dl.hasDeadline ? `<div class="progress is-${dl.tone}"><span style="width:${dl.progress}%"></span></div>` : ''}
                </div>
            </td>
            <td class="col-actions is-wrap">
                <button type="button" class="btn btn-outline btn-sm" onclick="juradoAbrirDocumento('${encodeURIComponent(t.id)}')"
                        title="Abrir el PDF o Word asignado">
                    <i data-lucide="file-text" width="14" height="14"></i>
                    <span>Abrir</span>
                </button>
                <button type="button" class="btn btn-outline btn-sm !text-indigo-600 !border-indigo-200 hover:!bg-indigo-50"
                        onclick="openAiModalForThesis('${encodeURIComponent(t.id)}', '', '', '${encodeURIComponent(t.current_stage || 'PROYECTO')}')"
                        title="Revisión con IA (ayuda a la revisión)">
                    <i data-lucide="sparkles" width="14" height="14"></i>
                    <span>IA</span>
                </button>
                <a href="detalle.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(t.current_stage || 'PROYECTO')}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="14" height="14"></i>
                    <span>Detalle</span>
                </a>
                <a href="evaluacion.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(t.current_stage || 'PROYECTO')}"
                   class="btn ${evalDone ? 'btn-outline' : 'btn-primary'} btn-sm"
                   ${evalDone ? 'title="Dictamen registrado · vista de solo lectura"' : 'title="Registrar dictamen"'}>
                    <i data-lucide="${evalDone ? 'file-check-2' : 'edit-3'}" width="14" height="14"></i>
                    <span>Evaluar</span>
                </a>
            </td>
        </tr>`;
    }).join('');

    UI.refreshIcons();
}

/** Abre en una pestaña nueva el PDF/Word del expediente (descarga autenticada). */
window.juradoAbrirDocumento = async function (thesisId) {
    const id = decodeURIComponent(thesisId);
    const doc = JuryState.docs[id];
    if (!doc || !doc.id) {
        UI.notify('Esta tesis aún no tiene un documento adjunto.', 'warning');
        return;
    }
    try {
        const blob = await api.getBlob(`/documents/file/${doc.id}`);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
        console.error('[Jurado] No se pudo abrir el documento:', err);
        UI.notify('No se pudo abrir el documento.', 'error');
    }
};

/** Descarga autenticada usada por document-viewer.js en el panel del jurado. */
window.downloadDocument = async function (documentId, fileName) {
    try {
        const blob = await api.getBlob(`/documents/file/${documentId}?download=1`);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || 'documento';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
        console.error('[Jurado] No se pudo descargar el documento:', err);
        UI.notify('No se pudo descargar el documento.', 'error');
    }
};

/** Badge visual para la etapa actual. */
function renderStageBadge(stage) {
    const cfg = STAGES[stage] || STAGES.PROYECTO;
    const tones = { PROYECTO: 'badge-primary', BORRADOR: 'badge-warning', SUSTENTACION: 'badge-success' };
    const tone = tones[stage] || 'badge-neutral';
    const duration = cfg.duration ? ` · ${UI.escapeHTML(cfg.duration)}` : '';
    return `<span class="badge ${tone}"><i data-lucide="${cfg.icon}" width="12" height="12"></i> ${UI.escapeHTML(cfg.label)}${duration}</span>`;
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
/* Detalle del expediente (con pestañas de etapa)                        */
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

    const activeStage = getActiveStage() || 'PROYECTO';
    // El backend filtra las evaluaciones según la etapa solicitada.
    const thesis = await api.get(`/theses/${id}?stage=${activeStage}`);

    if (!thesis || thesis.error || !thesis.title) {
        setText('thesisTitle', 'No se pudo cargar el expediente');
        UI.notify('No se pudo cargar el expediente solicitado.', 'error');
        return;
    }

    if (window.Academico) window.Academico.mount('academicoBadge', thesis, activeStage, true);

    renderThesisHeader(thesis);
    renderThesisMeta(thesis);
    renderStageTabs(thesis, activeStage);
    renderJuries(thesis.juries || [], thesis.my_jury, id);

    // Plantilla Word + justificación del dictamen, dentro de la pestaña activa.
    const evalLink = document.getElementById('justificacionEvalLink');
    if (evalLink) evalLink.href = `evaluacion.php?id=${encodeURIComponent(id)}&stage=${activeStage}`;
    const templateBtn = document.getElementById('juryTemplateBtnDetalle');
    if (templateBtn) templateBtn.onclick = () => downloadJuryReportTemplate(templateBtn);
    await renderSignedReportList('justificacionList', id, activeStage);

    await renderThesisDocument(thesis);

    UI.refreshIcons();
}



function renderStageTabs(thesis, activeStage, baseFile) {
    const container = document.getElementById('stageTabs');
    if (!container) return;
    const currentStage = thesis.current_stage || 'PROYECTO';
    const currentOrder = STAGES[currentStage]?.order ?? 0;

    container.innerHTML = STAGE_KEYS.map(key => {
        const cfg = STAGES[key];
        const isActive = key === activeStage;
        const isFuture = cfg.order > currentOrder;
        const isCompleted = cfg.order < currentOrder;
        const cls = isActive ? 'stage-tab active' : isFuture ? 'stage-tab disabled' : 'stage-tab';
        const icon = isCompleted ? 'check-circle-2' : cfg.icon;
        const page = baseFile || 'detalle.php';
        const href = isFuture ? '#' : `${page}?id=${thesis.id}&stage=${key}`;

        return `<a href="${href}" class="${cls}" ${isFuture ? 'onclick="return false" aria-disabled="true"' : ''}>
                    <i data-lucide="${icon}" width="16" height="16"></i>
                    <span>${UI.escapeHTML(cfg.fullLabel)}</span>
                    ${isCompleted ? '<span class="badge badge-success" style="font-size:.6rem">✓</span>' : ''}
                </a>`;
    }).join('');
}

function renderThesisHeader(t) {
    setText('thesisTitle', t.title || 'Detalle del expediente');
    setText('thesisAuthorName', t.author || 'No disponible');
    setText('thesisStudentCode', t.student_code || 'No disponible');

    const stage = getActiveStage() || t.current_stage || 'PROYECTO';
    ['evalLinkHeader', 'evalLinkBtn'].forEach(elId => {
        const el = document.getElementById(elId);
        if (el) el.href = `evaluacion.php?id=${encodeURIComponent(t.id)}&stage=${stage}`;
    });
}

function renderThesisMeta(t) {
    const badge = document.getElementById('thesisStatusBadge');
    if (badge) badge.innerHTML = UI.statusBadge(t.stage_status || t.status);

    setText('thesisProgram', t.program_type || '—');
    setText('thesisSubmissionDate', UI.formatDateTime(t.submission_date));

    // Plazo restante (dinámico por etapa)
    const dl = UI.reviewDeadlineInfo(t);

    setText('thesisDeadlineText', dl.label);

    const bar = document.getElementById('thesisDeadlineBar');
    if (bar) {
        bar.hidden = !dl.hasDeadline;
        bar.className = `progress is-${dl.tone}`;
        const fill = bar.querySelector('span');
        if (fill) fill.style.width = `${dl.progress}%`;
    }

    // Mostrar etapa actual
    const stageInfo = document.getElementById('thesisCurrentStage');
    if (stageInfo) stageInfo.innerHTML = renderStageBadge(t.current_stage || 'PROYECTO');
}

function renderJuries(juries, myJury, thesisId) {
    const list = document.getElementById('juriesList');
    if (!list) return;
    const myJuryId = Number(myJury?.jury_id || myJury?.id || 0);

    // Orden del procedimiento, no el orden de llegada de la API.
    const ORDER = { PRESIDENTE: 1, SECRETARIO: 2, VOCAL: 3, ACCESITARIO: 4, AUXILIAR: 5, AUDITOR: 6, ASESOR: 7 };
    const roleOf = (j) => String((j && j.role) || '').toUpperCase();
    const effectiveRoleOf = (j) => String((j && (j.effective_role || j.role)) || '').toUpperCase();
    const sortKey = (jury) => {
        const role = roleOf(jury);
        const base = ORDER[role] || 99;
        return base * 10 + (role === 'ACCESITARIO' ? Number(jury.reserve_slot || 9) : 0);
    };
    const juryRoleLabel = (jury) => {
        if (window.TernaLabels && typeof TernaLabels.labelOf === 'function') {
            return TernaLabels.labelOf(jury);
        }
        const role = roleOf(jury);
        if (role === 'ACCESITARIO') return `Accesitario ${Number(jury.reserve_slot) || ''}`.trim();
        return role || 'Jurado';
    };
    const sorted = (Array.isArray(juries) ? juries : []).slice()
        .sort((a, b) => sortKey(a) - sortKey(b));

    // Resumen compacto: tres titulares operativos y dos accesitarios numerados.
    const summary = document.getElementById('jurySummary');
    if (summary) {
        const titulares = sorted.filter(j =>
            j.is_active && ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].includes(effectiveRoleOf(j))
        );
        const accesitarios = sorted.filter(j => roleOf(j) === 'ACCESITARIO');
        const enReserva = accesitarios.filter(j => String(j.status || '').toUpperCase() === 'EN_RESERVA');
        const aprobados = titulares.filter(j => String(j.evaluation_status || '').toUpperCase() === 'APROBADO').length;
        summary.innerHTML = `
            <span class="badge badge-primary">${titulares.length}/3 titulares activos</span>
            <span class="badge badge-neutral">${accesitarios.length}/2 accesitarios</span>
            <span class="badge badge-warning">${enReserva.length} en reserva</span>
            <span class="badge ${aprobados === 3 ? 'badge-success' : 'badge-warning'}">Dictamen ${aprobados}/3</span>`;
    }

    if (!sorted.length) {
        list.innerHTML = `<li class="text-muted text-center" style="font-size:.75rem;padding:.75rem">
                            No se registró jurado para este expediente.</li>`;
        return;
    }

    list.innerHTML = sorted.map(j => {
        const status = j.evaluation_status || 'PENDIENTE';
        const tone = {
            APROBADO: 'badge-success',
            RECHAZADO: 'badge-danger',
            OBSERVADO: 'badge-warning'
        }[status] || 'badge-neutral';
        const role = roleOf(j);
        const roleLabel = juryRoleLabel(j);
        const category = String(j.category || '').toUpperCase();
        const categoryBadge = category
            ? `<span class="badge badge-neutral shrink-0" style="font-size:9px">${UI.escapeHTML(category)}</span>`
            : '';

        const juryStatus = String(j.status || '').toUpperCase();
        const juryStatusBadge = juryStatus === 'EN_RESERVA'
            ? '<span class="badge badge-neutral shrink-0" title="No tiene acceso ni evaluación hasta activación formal">En reserva</span>'
            : juryStatus === 'INCUMPLIDO'
                ? '<span class="badge badge-danger shrink-0">Sustituido</span>'
                : juryStatus === 'ACEPTADO'
            ? '<span class="badge badge-success shrink-0" title="Aceptación de participación registrada"><i data-lucide="check" width="10" height="10"></i> Aceptado</span>'
            : (juryStatus === 'RECHAZADO'
                ? '<span class="badge badge-danger shrink-0">Rechazado</span>'
                : (role === 'ACCESITARIO' && j.is_active
                    ? '<span class="badge badge-primary shrink-0">Accesitario activado</span>'
                    : '<span class="badge badge-warning shrink-0" title="Pendiente de confirmar participación">Asignado</span>'));

        const isMyAssignment = Number(j.jury_id || j.id) === myJuryId;
        const responseActions = isMyAssignment && juryStatus === 'ASIGNADO'
            ? `<div class="row gap-2 mt-2">
                <button type="button" class="btn btn-primary btn-sm" data-jury-response="accept" data-jury-id="${Number(j.jury_id || j.id)}" data-thesis-id="${Number(thesisId || j.thesis_id || '')}">Aceptar asignación</button>
                <button type="button" class="btn btn-outline btn-sm" data-jury-response="reject" data-jury-id="${Number(j.jury_id || j.id)}" data-thesis-id="${Number(thesisId || j.thesis_id || '')}">Rechazar</button>
              </div>` : '';

        return `
        <li class="list-item">
            <div class="row gap-2 min-w-0">
                <i data-lucide="user-check" width="16" height="16" style="color:var(--c-slate-500);flex-shrink:0"></i>
                <div class="min-w-0">
                    <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                        ${UI.escapeHTML(j.teacher_name || j.jury_name || 'Jurado no disponible')}
                    </p>
                    <span class="text-muted" style="font-size:.6875rem">${UI.escapeHTML(roleLabel)}</span>
                </div>
                ${categoryBadge}
            </div>
            <div class="row gap-1.5 shrink-0 items-center">
                ${juryStatusBadge}
                <span class="badge ${tone}">${UI.escapeHTML(status)}</span>
            </div>
            ${responseActions}
        </li>`;
    }).join('');

    if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
}

/** Prepara el visor (inline + descarga) y renderiza el contenido del documento. */
async function renderThesisDocument(t) {
    const doc = (t.documents && t.documents.length) ? t.documents[0] : null;

    const placeholder = document.getElementById('docPlaceholder');
    const viewer = document.getElementById('docViewer');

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

    const suffix = asDownload ? '?download=1' : '';

    try {
        // api.getBlob añade /api y el JWT; el fetch crudo con API_BASE_URL
        // era rechazado por el proxy (403 forbidden_path).
        const blob = await api.getBlob(`/documents/file/${documentId}${suffix}`);
        el.href = URL.createObjectURL(blob);
        el.classList.remove('is-disabled');
    } catch (err) {
        console.error(`[Jurado] No se pudo preparar el enlace ${elementId}:`, err);
        UI.notify('No se pudo preparar el documento para visualización.', 'error');
    }
}

/* ===================================================================== */
/* Evaluación: datos + observaciones / rúbrica                           */
/* ===================================================================== */

/** Estado de la vista de evaluación. */
const EvaluationState = {
    thesisId: null, evaluation: null, stage: null, signedReportId: null,
    readOnly: false, observationSaving: false, dictamenSaving: false,
};

async function initEvaluationView() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const stage = (params.get('stage') || '').toUpperCase();

    if (!id) {
        UI.notify('Seleccione un expediente para evaluar.', 'error');
        return;
    }
    EvaluationState.thesisId = id;
    EvaluationState.stage = STAGES[stage] ? stage : null;

    const thesis = await api.get(`/theses/${id}`);
    if (thesis && !thesis.error) {
        setText('evalAuthorName', thesis.author || 'No disponible');

        // Mostrar la etapa en el encabezado
        const resolvedStage = EvaluationState.stage || thesis.current_stage || 'PROYECTO';
        EvaluationState.stage = resolvedStage;
        const stageCfg = STAGES[resolvedStage] || STAGES.PROYECTO;

        if (window.Academico) window.Academico.mount('academicoBadge', thesis, resolvedStage, true);

        const stageLabel = document.getElementById('evalStageLabel');
        if (stageLabel) stageLabel.innerHTML = renderStageBadge(resolvedStage);

        const stageTitle = document.getElementById('evalStageTitle');
        if (stageTitle) stageTitle.textContent = `Dictamen — ${stageCfg.fullLabel}`;

        const docLink = document.getElementById('evalDocLink');
        if (docLink) docLink.href = `detalle.php?id=${encodeURIComponent(thesis.id)}&stage=${resolvedStage}`;

        // Misma navegación por etapas que en el detalle.
        renderStageTabs(thesis, resolvedStage, 'evaluacion.php');

        // Adaptar interfaz según etapa
        adaptEvaluationUI(resolvedStage, thesis);
    }

    const resolvedStage = EvaluationState.stage || 'PROYECTO';
    await resolvePendingEvaluation(id, resolvedStage);
    await loadExistingSignedReport(resolvedStage);
    await renderSignedReportList(
        'signedReportList', id, resolvedStage,
        EvaluationState.evaluation ? EvaluationState.evaluation.jury_id : null);

    if (EvaluationState.evaluation && EvaluationState.evaluation.id) {
        await loadObservations(EvaluationState.evaluation.id);
    }
    refreshObservationsState();

    document.getElementById('btnSubmitEval')?.addEventListener('click', submitDictamen);
    document.getElementById('addObsBtn')?.addEventListener('click', addObservation);
    document.getElementById('signedReportFile')?.addEventListener('change', uploadSignedStageReport);
    document.getElementById('juryTemplateBtn')?.addEventListener('click', downloadJuryReportTemplate);

    UI.refreshIcons();
}

/** Mantiene la evaluación en dos paneles: informe firmado y dictamen. */
function adaptEvaluationUI(stage, thesis) {
    const grid = document.querySelector('.jury-eval-grid');
    grid?.classList.remove('has-rubric');

    // Modo lectura si la etapa ya fue superada
    const currentStage = thesis?.current_stage || 'PROYECTO';
    const currentOrder = STAGES[currentStage]?.order ?? 0;
    const evalOrder = STAGES[stage]?.order ?? 0;
    if (evalOrder < currentOrder) {
        UI.notify('Esta etapa ya fue completada. Visualización en modo lectura.', 'info');
        disableEvaluationForm(true);
    }
}

/**
 * Obtiene la evaluación del jurado autenticado para la etapa indicada.
 */
async function resolvePendingEvaluation(thesisId, stage) {
    const stageParam = stage ? `?stage=${stage}` : '';
    const evaluation = await api.get(`/evaluations/my/thesis/${thesisId}${stageParam}`);

    if (!evaluation || evaluation.error || !evaluation.id) {
        const message = (evaluation && evaluation.error)
            ? evaluation.error
            : 'No existe una evaluación asignada a su usuario para este expediente.';
        UI.notify(message, 'error');
        disableEvaluationForm(true);
        return;
    }

    const isClosed = !!evaluation.completed_date
        || evaluation.status === 'APROBADO'
        || evaluation.status === 'OBSERVADO'
        || evaluation.status === 'RECHAZADO';

    EvaluationState.evaluation = evaluation;

    // Cargar rúbrica si existe
    if (evaluation.rubric_dominio != null || evaluation.rubric_metodologia != null || evaluation.rubric_defensa != null) {
        loadRubricValues(evaluation);
    }

    // Cargar comentarios (opcionales)
    const commentsEl = document.getElementById('comments');
    if (commentsEl && evaluation.comments) {
        commentsEl.value = evaluation.comments;
    }

    if (isClosed) {
        UI.notify('Esta evaluación ya fue dictaminada y no admite cambios.', 'info');
        disableEvaluationForm(true);
        markCurrentDictamen(evaluation.status);
        return;
    }

    markCurrentDictamen(evaluation.status);
}

/** Carga valores de rúbrica en los inputs. */
function loadRubricValues(evaluation) {
    const fields = ['rubric_dominio', 'rubric_metodologia', 'rubric_defensa'];
    fields.forEach(f => {
        const el = document.getElementById(f);
        if (el && evaluation[f] != null) el.value = evaluation[f];
    });
    const total = document.getElementById('rubric_total');
    if (total && evaluation.rubric_total != null) {
        total.textContent = evaluation.rubric_total.toFixed(1);
    }
}

/** Preselecciona el radio que corresponde al estado actual de la evaluación. */
function markCurrentDictamen(status) {
    if (status == null) return;
    if (!['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(status)) return;
    const radio = document.querySelector(`input[name="result"][value="${status}"]`);
    if (radio) radio.checked = true;
}

function rotateObservationInput(status) {
    const list = document.getElementById('obsList');
    const hasObservations = !!list && list.children.length > 0;
    if (!hasObservations) return;
    if (status === 'APROBADO' || status === 'RECHAZADO') return;
    markCurrentDictamen('OBSERVADO');
}

function disableEvaluationForm(disabled) {
    EvaluationState.readOnly = disabled;
    const button = document.getElementById('btnSubmitEval');
    if (button) button.disabled = disabled;
    const add = document.getElementById('addObsBtn');
    if (add) add.disabled = disabled;
    // Disable rubric inputs too
    document.querySelectorAll('.rubric-input').forEach(el => { el.disabled = disabled; });
    const comments = document.getElementById('comments');
    if (comments) comments.disabled = disabled;
    document.querySelectorAll(
        '#obsInput, #obsPage, #signedReportFile, input[name="result"], .obs-remove'
    ).forEach(el => { el.disabled = disabled; });
}

/** Carga las observaciones ya registradas en el backend. */
async function loadObservations(evaluationId) {
    const data = await api.get(`/observations/evaluation/${evaluationId}`);
    const list = document.getElementById('obsList');
    if (!list) return;

    list.innerHTML = '';

    if (Array.isArray(data)) {
        data.forEach(obs => list.appendChild(createObservationNode(
            obs.description, obs.page_number, obs.id, obs.can_delete === true,
        )));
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

    if (!EvaluationState.evaluation || EvaluationState.readOnly) {
        UI.notify('No hay una evaluación activa para registrar observaciones.', 'error');
        return;
    }
    if (EvaluationState.observationSaving || EvaluationState.dictamenSaving) return;

    const pageNumber = pageInput && pageInput.value ? Number(pageInput.value) : null;
    if (pageNumber !== null && (!Number.isInteger(pageNumber) || pageNumber < 1)) {
        UI.notify('La página debe ser un entero positivo.', 'error');
        return;
    }

    EvaluationState.observationSaving = true;
    UI.setLoading(button, true, 'Guardando…');
    try {
        const response = await api.post(
            `/evaluations/${EvaluationState.evaluation.id}/observations`,
            { description, page_number: pageNumber }
        );
        if (!response || response.error || !response.observation_id) {
            throw new Error(response?.error || 'Respuesta inválida del servidor.');
        }
        EvaluationState.evaluation.status = response.evaluation_status || 'EN_CURSO';
        const list = document.getElementById('obsList');
        list?.appendChild(createObservationNode(
            description, pageNumber, response.observation_id, response.can_delete === true,
        ));
        if (input) input.value = '';
        if (pageInput) pageInput.value = '';
        refreshObservationsState();
        UI.refreshIcons();
        UI.notify('Observación preliminar guardada. Envíe el dictamen para finalizar la revisión.', 'success');
    } catch (err) {
        UI.notify(`No se pudo registrar la observación: ${err.message}`, 'error');
    } finally {
        EvaluationState.observationSaving = false;
        UI.setLoading(button, false);
        if (button) button.disabled = EvaluationState.readOnly;
    }
}

/** Nodo de lista para una observación (nueva o existente). */
function createObservationNode(description, pageNumber, id, canDelete = false) {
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
        ${canDelete && !EvaluationState.readOnly ? `<button type="button"
            class="btn btn-ghost btn-icon btn-ghost-danger obs-remove shrink-0"
            title="Eliminar observación preliminar" aria-label="Eliminar observación preliminar">
            <i data-lucide="trash-2" width="15" height="15"></i>
        </button>` : ''}`;

    const evaluationId = EvaluationState.evaluation?.id;
    li.querySelector('.obs-remove')?.addEventListener('click', async (event) => {
        if (!evaluationId || !id || EvaluationState.readOnly
                || EvaluationState.observationSaving || EvaluationState.dictamenSaving) return;
        const button = event.currentTarget;
        EvaluationState.observationSaving = true;
        UI.setLoading(button, true);
        try {
            const response = await api.delete(`/evaluations/${evaluationId}/observations/${id}`);
            if (!response || response.error) throw new Error(response?.error || 'Respuesta inválida del servidor.');
            li.remove();
            refreshObservationsState();
            UI.notify('Observación preliminar eliminada.', 'success');
        } catch (err) {
            UI.notify(`No se pudo eliminar la observación: ${err.message}`, 'error');
        } finally {
            EvaluationState.observationSaving = false;
            UI.setLoading(button, false);
            button.disabled = EvaluationState.readOnly;
        }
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

/**
 * Muestra, dentro de la pestaña de etapa, el informe Word/PDF con el que el
 * jurado justificó su Aprobado, Observado o Rechazado.
 */
async function renderSignedReportList(containerId, thesisId, stage, juryId) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '<p class="text-muted" style="font-size:.75rem">Cargando…</p>';
    try {
        const docs = await api.get(`/documents/thesis/${encodeURIComponent(thesisId)}`);
        const stageTag = String(stage || '').toLowerCase();
        const juryTag = juryId == null ? '' : `jurado ${juryId}`;
        const reports = (Array.isArray(docs) ? docs : []).filter(d => {
            if (String(d.type || '').toUpperCase() !== 'INFORME_JURADO') return false;
            const name = String(d.file_name || d.name || '').toLowerCase();
            return (!stageTag || name.includes(stageTag)) && (!juryTag || name.includes(juryTag));
        });
        if (!reports.length) {
            box.innerHTML = '<p class="text-muted" style="font-size:.75rem">Aún no hay informe adjunto para esta etapa.</p>';
            return;
        }
        box.innerHTML = reports.map(d => {
            return `<div class="list-item" style="padding:.6rem 0;border-bottom:1px solid var(--border-soft)">
                <div class="row-between gap-2 min-w-0">
                    <div class="min-w-0">
                        <p class="font-semibold truncate" style="font-size:.8125rem" title="${UI.escapeAttr(d.name || '')}">
                            <i data-lucide="file-check-2" width="14" height="14"></i>
                            ${UI.escapeHTML(d.name || d.file_name || 'Informe del jurado')}
                        </p>
                        <p class="text-muted" style="font-size:.7rem">${UI.escapeHTML(d.uploaded_at || '')}</p>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm shrink-0"
                            onclick="downloadDocument('${UI.escapeAttr(d.id)}','${UI.escapeAttr(d.name || 'informe')}')">
                        <i data-lucide="download" width="13" height="13"></i><span>Descargar</span>
                    </button>
                </div>
            </div>`;
        }).join('');
        UI.refreshIcons();
    } catch (err) {
        box.innerHTML = '<p class="text-muted" style="font-size:.75rem">No se pudieron cargar los informes.</p>';
    }
}

async function loadExistingSignedReport(stage) {
    const docs = await api.get(`/documents/thesis/${encodeURIComponent(EvaluationState.thesisId)}`);
    if (!Array.isArray(docs)) return;
    const tag = `jurado ${EvaluationState.evaluation?.jury_id} ${stage}`.toLowerCase();
    const report = docs.find(d => String(d.type || '').toUpperCase() === 'INFORME_JURADO'
        && String(d.file_name || d.name || '').toLowerCase().includes(tag));
    if (report) {
        EvaluationState.signedReportId = report.id;
        const status = document.getElementById('signedReportStatus');
        if (status) status.textContent = `Informe firmado adjunto: ${report.file_name || report.name}`;
    }
}

/** Descarga la plantilla Word del informe (compartida por todas las etapas). */
async function downloadJuryReportTemplate(button) {
    // Acepta tanto el botón como el evento: los onclick inline pueden pasar
    // el evento como primer argumento.
    if (button && button.type === 'event') {
        button = button.currentTarget || document.getElementById('juryTemplateBtn');
    }
    button = button || document.getElementById('juryTemplateBtn');
    const target = button && button.tagName ? button : null;

    if (target) UI.setLoading(target, true, 'Descargando…');
    try {
        const blob = await api.getBlob('/documents/jury-report-template');

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Informe_de_etapa_Jurado.docx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
        console.error('[Jurado] No se pudo descargar la plantilla Word:', err);
        UI.notify('No se pudo descargar la plantilla Word.', 'error');
    } finally {
        if (target) UI.setLoading(target, false);
    }
}

async function uploadSignedStageReport() {
    const fileInput = document.getElementById('signedReportFile');
    const status = document.getElementById('signedReportStatus');
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;
    if (!file) return;
    if (!/\.(pdf|docx?)$/i.test(file.name)) {
        UI.notify('El informe firmado debe ser PDF o Word (DOC/DOCX).', 'error');
        fileInput.value = '';
        return;
    }
    if (!EvaluationState.evaluation || !EvaluationState.stage) {
        UI.notify('No se pudo determinar la evaluación o la etapa actual.', 'error');
        fileInput.value = '';
        return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('thesis_id', EvaluationState.thesisId);
    // El backend exige este tag para vincular el PDF con el jurado y la etapa.
    formData.append('name', `Jurado ${EvaluationState.evaluation.jury_id} ${String(EvaluationState.stage).toUpperCase()} - ${file.name}`);
    formData.append('type', 'INFORME_JURADO');
    formData.append('stage', EvaluationState.stage);

    // UI.setLoading no aplica sobre <input type="file">; se deshabilita y se
    // informa por el texto de estado.
    fileInput.disabled = true;
    if (status) status.textContent = 'Subiendo informe…';
    let response;
    try {
        response = await api.request('/documents/upload', { method: 'POST', body: formData });
    } finally {
        fileInput.disabled = false;
    }
    if (!response || response.error || !response.document) {
        UI.notify((response && response.error) || 'No se pudo subir el informe firmado.', 'error');
        return;
    }
    EvaluationState.signedReportId = response.document.id;
    if (status) status.textContent = `Informe firmado adjunto: ${response.document.name}`;
    UI.notify('Informe firmado enviado a Secretaría.', 'success');
}

async function submitDictamen() {
    if (EvaluationState.readOnly || EvaluationState.dictamenSaving) return;
    if (EvaluationState.observationSaving) {
        UI.notify('Espere a que termine de guardar o eliminar la observación.', 'info');
        return;
    }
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
    const stage = EvaluationState.stage || 'PROYECTO';
    const stageCfg = STAGES[stage] || STAGES.PROYECTO;
    const confirmed = window.confirm(
        `¿Confirma registrar el dictamen como "${result}" para la etapa "${stageCfg.fullLabel}"?\nEsta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    const button = document.getElementById('btnSubmitEval');
    if (result !== 'OBSERVADO' && !EvaluationState.signedReportId) {
        UI.notify('Adjunte el informe firmado antes de aprobar o rechazar la etapa.', 'error');
        document.getElementById('signedReportFile')?.focus();
        return;
    }
    UI.setLoading(button, true, 'Enviando dictamen…');

    const payload = {
        result,
        ...(EvaluationState.signedReportId ? { signed_report_id: EvaluationState.signedReportId } : {})
    };

    // Comentarios opcionales
    const commentsEl = document.getElementById('comments');
    if (commentsEl && commentsEl.value.trim()) {
        payload.comments = commentsEl.value.trim();
    }

    // Rúbrica para SUSTENTACION
    if (stage === 'SUSTENTACION') {
        const rubric = {};
        const dominio = document.getElementById('rubric_dominio');
        const metodo = document.getElementById('rubric_metodologia');
        const defensa = document.getElementById('rubric_defensa');
        if (dominio && dominio.value) rubric.dominio = Number(dominio.value);
        if (metodo && metodo.value) rubric.metodologia = Number(metodo.value);
        if (defensa && defensa.value) rubric.defensa = Number(defensa.value);
        if (Object.keys(rubric).length > 0) payload.rubric = rubric;
    }

    EvaluationState.dictamenSaving = true;
    try {
        const response = await api.post(
            `/evaluations/${EvaluationState.evaluation.id}/complete`, payload
        );
        if (!response || response.error) throw new Error(response?.error || 'Respuesta inválida del servidor.');
        EvaluationState.evaluation.status = result;
        UI.notify(`Dictamen "${result}" registrado exitosamente para ${stageCfg.fullLabel}.`, 'success');
        disableEvaluationForm(true);
        setTimeout(() => { window.location.href = 'listado.php'; }, 1200);
    } catch (err) {
        UI.notify(`No se pudo registrar el dictamen: ${err.message}`, 'error');
    } finally {
        EvaluationState.dictamenSaving = false;
        UI.setLoading(button, false);
        if (button) button.disabled = EvaluationState.readOnly;
    }
}

/* ===================================================================== */
/* Revisión con IA (sugerencia para el jurado)                            */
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

window.openAiModalForThesis = async function (thesisId, thesisTitle, authorName, stage) {
    stage = stage || 'BORRADOR';
    const modal = document.getElementById('aiReviewModal');
    const modalTitle = document.getElementById('aiModalTitle');
    const modalSubtitle = document.getElementById('aiModalSubtitle');
    const modalBody = document.getElementById('aiModalBody');
    const footerActions = document.getElementById('aiModalFooterActions');

    if (!modal || !modalBody) {
        window.location.href = `detalle.php?id=${encodeURIComponent(thesisId)}&review_ia=1&stage=${stage}`;
        return;
    }

    modal.classList.remove('hidden');
    const stageCfg = STAGES[stage] || STAGES.BORRADOR;
    if (modalTitle) {
        const cleanTitle = thesisTitle ? `"${thesisTitle.length > 50 ? thesisTitle.slice(0, 50) + '…' : thesisTitle}"` : 'Expediente';
        modalTitle.textContent = `Revisión con IA: ${cleanTitle}`;
    }
    if (modalSubtitle) {
        modalSubtitle.textContent = `Tesista: ${authorName || '—'} · Etapa: ${stageCfg.fullLabel}`;
    }

    modalBody.innerHTML = `
        <div class="empty-state py-12 flex flex-col items-center justify-center text-center">
            <span class="spinner w-8 h-8 !border-indigo-200 !border-t-indigo-600 mb-4"></span>
            <p class="font-bold text-slate-800 text-sm">Analizando expediente con Inteligencia Artificial…</p>
            <p class="text-xs text-slate-500 mt-1 max-w-md">Extrayendo texto del documento, validando secciones obligatorias, calculando similitud semántica contra el corpus y estimando probabilidad de aprobación.</p>
        </div>`;

    if (footerActions) {
        footerActions.innerHTML = `
            <a href="detalle.php?id=${encodeURIComponent(thesisId)}&stage=${stage}" class="btn btn-outline btn-sm">
                <i data-lucide="eye" width="14" height="14"></i>
                <span>Ver expediente</span>
            </a>
            <a href="evaluacion.php?id=${encodeURIComponent(thesisId)}&stage=${stage}" class="btn btn-primary btn-sm">
                <i data-lucide="edit-3" width="14" height="14"></i>
                <span>Evaluar</span>
            </a>
            <button type="button" class="btn btn-outline btn-sm" onclick="closeAiModal()">Cerrar</button>`;
    }
    UI.refreshIcons();

    try {
        const report = await api.post(`/ai/review/${encodeURIComponent(thesisId)}?stage=${stage}`, {});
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
        initAiReferenceSearch(modalBody, report);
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

window.closeAiModal = function () {
    const modal = document.getElementById('aiReviewModal');
    if (modal) modal.classList.add('hidden');
};

async function runAiReview() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const stage = (params.get('stage') || getActiveStage() || 'BORRADOR').toUpperCase();
    if (!id) {
        UI.notify('Seleccione un expediente para revisar con IA.', 'error');
        return;
    }

    const btn = document.getElementById('aiReviewBtn');
    const panel = document.getElementById('aiReviewPanel');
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

    const report = await api.post(`/ai/review/${encodeURIComponent(id)}?stage=${stage}`, {});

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
    initAiReferenceSearch(results, report);
    UI.refreshIcons();
}

function initAiReferenceSearch(container, report) {
    const input = container.querySelector('#aiReferenceSearchInput');
    const searchButton = container.querySelector('#aiReferenceSearchButton');
    const searchResults = container.querySelector('#aiReferenceSearchResults');
    const selectedList = container.querySelector('#aiReferenceSelected');
    const applyButton = container.querySelector('#aiReferenceApplyButton');
    if (!input || !searchButton || !searchResults || !selectedList || !applyButton) return;

    const selected = new Map(
        (report.reference_examples || []).map(example => [Number(example.thesis_id), example])
    );
    let available = new Map();

    const renderSelected = () => {
        selectedList.innerHTML = selected.size
            ? Array.from(selected.values()).map(example => `
                <li class="row-between text-xs">
                    <span>${UI.escapeHTML(example.title)} · ${UI.escapeHTML(example.category_label)}</span>
                    <button type="button" class="btn btn-outline btn-sm" data-remove-reference="${example.thesis_id}">
                        Quitar
                    </button>
                </li>`).join('')
            : '<li class="text-muted text-xs">Aún no seleccionó ejemplos.</li>';
        applyButton.disabled = selected.size === 0;
    };

    searchButton.addEventListener('click', async () => {
        const term = input.value.trim();
        if (!term) {
            searchResults.innerHTML = '<p class="text-muted text-xs">Escriba un título, código o término para buscar.</p>';
            return;
        }

        UI.setLoading(searchButton, true, 'Buscando…');
        try {
            const response = await api.get(`/theses/?search=${encodeURIComponent(term)}`);
            if (!Array.isArray(response)) {
                searchResults.innerHTML = `<p class="text-danger text-xs">${UI.escapeHTML(response?.error || 'No se pudo completar la búsqueda.')}</p>`;
                return;
            }

            available = new Map();
            response.forEach(thesis => {
                const status = String(thesis.status || '').toUpperCase();
                const category = ['APROBADO', 'SUSTENTADO'].includes(status)
                    ? 'favorable'
                    : ['OBSERVADO', 'RECHAZADO'].includes(status)
                        ? 'requiere_revision' : null;
                if (!category || Number(thesis.id) === Number(report.thesis_id)) return;
                available.set(Number(thesis.id), {
                    thesis_id: Number(thesis.id),
                    title: thesis.title || 'Tesis sin título',
                    status,
                    category,
                    category_label: category === 'favorable' ? 'Resultado favorable' : 'Requiere revisión',
                });
            });

            const results = Array.from(available.values());
            searchResults.innerHTML = results.length
                ? results.map(example => `
                    <li class="row-between text-xs">
                        <span>${UI.escapeHTML(example.title)} · ${UI.escapeHTML(example.status)}</span>
                        <button type="button" class="btn btn-outline btn-sm"
                                data-add-reference="${example.thesis_id}">
                            ${selected.has(example.thesis_id) ? 'Seleccionada' : 'Agregar'}
                        </button>
                    </li>`).join('')
                : '<p class="text-muted text-xs">No hay tesis aprobadas, sustentadas, observadas o rechazadas que coincidan y estén disponibles para su rol.</p>';
        } catch (error) {
            searchResults.innerHTML = `<p class="text-danger text-xs">${UI.escapeHTML(error.message || 'Error al buscar referencias.')}</p>`;
        } finally {
            if (container.contains(searchButton)) UI.setLoading(searchButton, false);
        }
    });

    searchResults.addEventListener('click', event => {
        const button = event.target.closest?.('[data-add-reference]');
        if (!button) return;
        const id = Number(button.dataset.addReference);
        const example = available.get(id);
        if (!example || selected.has(id)) return;

        for (const [selectedId, selectedExample] of selected) {
            if (selectedExample.category === example.category) selected.delete(selectedId);
        }
        selected.set(id, example);
        renderSelected();
        searchResults.querySelectorAll('[data-add-reference]').forEach(resultButton => {
            resultButton.textContent = selected.has(Number(resultButton.dataset.addReference))
                ? 'Seleccionada' : 'Agregar';
        });
    });

    selectedList.addEventListener('click', event => {
        const button = event.target.closest?.('[data-remove-reference]');
        if (!button) return;
        selected.delete(Number(button.dataset.removeReference));
        renderSelected();
        searchResults.querySelectorAll('[data-add-reference]').forEach(resultButton => {
            resultButton.textContent = selected.has(Number(resultButton.dataset.addReference))
                ? 'Seleccionada' : 'Agregar';
        });
    });

    applyButton.addEventListener('click', async () => {
        UI.setLoading(applyButton, true, 'Comparando…');
        const stage = report.stage || getActiveStage() || 'BORRADOR';
        try {
            const response = await api.post(
                `/ai/review/${encodeURIComponent(report.thesis_id)}?stage=${encodeURIComponent(stage)}`,
                { reference_ids: Array.from(selected.keys()) }
            );
            if (!response || response.error) {
                UI.notify(response?.error || 'No se pudo comparar con los ejemplos.', 'error');
                return;
            }
            container.innerHTML = renderAiReview(response);
            initAiReferenceSearch(container, response);
            UI.refreshIcons();
        } catch (error) {
            UI.notify(error.message || 'Error al comparar con los ejemplos.', 'error');
        } finally {
            if (container.contains(applyButton)) UI.setLoading(applyButton, false);
        }
    });

    renderSelected();
}

/** Renderiza el reporte de revisión con IA (todo el contenido se escapa). */
function renderAiReview(r) {
    const warnings = (r.warnings || []).map(w => `
        <div class="alert alert-warning">
            <i data-lucide="alert-triangle" width="16" height="16"></i>
            <p>${UI.escapeHTML(w)}</p>
        </div>`).join('');

    // Stage-specific analysis
    let stageBlock = '';
    if (r.stage_analysis) {
        const sa = r.stage_analysis;
        if (sa.suggested_questions && sa.suggested_questions.length > 0) {
            stageBlock = `
            <div style="margin-top:1rem">
                <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                    <i data-lucide="message-circle-question" width="15" height="15"></i>
                    Preguntas sugeridas para la defensa
                </div>
                <ol class="stack-xs" style="padding-left:1.25rem">
                    ${sa.suggested_questions.map(q => `<li style="font-size:.8125rem">${UI.escapeHTML(q)}</li>`).join('')}
                </ol>
            </div>`;
        }
        if (sa.tip) {
            stageBlock += `
            <div class="alert alert-info" style="margin-top:.75rem">
                <i data-lucide="lightbulb" width="16" height="16"></i>
                <p>${UI.escapeHTML(sa.tip)}</p>
            </div>`;
        }
    }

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
            r.structure.sections.map(s => {
                const mentioned = !s.present && s.via === 'mencion';
                return `
                <li class="row-between" style="font-size:.8125rem">
                    <span class="row gap-2">
                        <i data-lucide="${s.present ? 'check-circle-2' : mentioned ? 'alert-circle' : 'x-circle'}"
                           width="14" height="14"
                           style="color:${s.present ? 'var(--c-emerald-500, #10b981)' : mentioned ? 'var(--c-amber-700, #b45309)' : 'var(--c-red-600, #dc2626)'}"></i>
                        ${UI.escapeHTML(s.label)}
                    </span>
                    <span class="badge ${s.present ? 'badge-success' : mentioned ? 'badge-warning' : 'badge-danger'}">
                        ${s.present ? 'Encabezado encontrado' : mentioned ? 'Mencionada, sin encabezado' : 'Faltante'}
                    </span>
                </li>`;
            }).join('') +
            '</ul>';
    }

    // Similitud
    const sim = r.similarity || { matches: [], max_percent: null, label: 'Sin datos', available: false };
    const simMatches = Array.isArray(sim.matches) ? sim.matches : [];
    const simAvailable = sim.available ?? simMatches.length > 0;
    const simTone = !simAvailable ? 'badge-neutral'
        : sim.label === 'Alta' ? 'badge-danger'
            : sim.label === 'Media' ? 'badge-warning' : 'badge-success';
    const matches = simMatches.filter(m => m.similarity_percent > 0).map(m => `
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
        `<li class="text-muted" style="font-size:.75rem">${simAvailable
            ? 'No se encontraron coincidencias relevantes en el corpus disponible.'
            : 'No hay tesis disponibles para comparar; la similitud no se puede estimar.'}</li>`;

    const referenceExamples = Array.isArray(r.reference_examples) ? r.reference_examples : [];
    const referenceExamplesHtml = referenceExamples.length ? `
        <ul class="stack-xs" style="margin-top:.5rem">
            ${referenceExamples.map(example => `
                <li class="text-xs">
                    <span class="badge ${example.category === 'favorable' ? 'badge-success' : 'badge-warning'}">
                        ${UI.escapeHTML(example.category_label)}
                    </span>
                    ${UI.escapeHTML(example.title)} · ${UI.escapeHTML(example.status)}
                    · similitud ${example.similarity_percent}% (${example.source === 'documento' ? 'documentos' : 'títulos'})
                </li>`).join('')}
        </ul>` : '';

    // Predicción
    const pred = r.prediction || {};
    const hasApprovalProbability = pred.probability_approval !== null
        && pred.probability_approval !== undefined
        && Number.isFinite(Number(pred.probability_approval));
    const approvalProbability = hasApprovalProbability ? Number(pred.probability_approval) : null;
    const isGood = pred.prediction === 'PROBABLE_APROBACION';
    const predictionTone = !hasApprovalProbability ? 'badge-neutral'
        : isGood ? 'badge-success'
            : approvalProbability < 40 ? 'badge-danger' : 'badge-warning';
    const predictionLabel = !hasApprovalProbability ? 'Sin datos'
        : isGood ? 'Probable aprobación'
            : approvalProbability < 40 ? 'Riesgo alto de observación' : 'Riesgo de observación';
    const trainingSamples = Number(pred.training_samples) || 0;
    const predictionModelHint = pred.model_source === 'sintetico'
        ? `Modelo de demostración con ${trainingSamples} registros sintéticos; la probabilidad es orientativa.`
        : pred.model_source
            ? `Modelo entrenado con ${trainingSamples} registros etiquetados.`
            : '';

    // Palabras clave
    const keywords = (r.keywords || []).map(k => `
        <span class="badge badge-neutral">${UI.escapeHTML(k.word)}
            <span class="text-muted">×${k.frequency}</span>
        </span>`).join('') ||
        '<span class="text-muted" style="font-size:.75rem">Sin palabras clave.</span>';

    // Stage badge
    const stageBadge = r.stage ? renderStageBadge(r.stage) : '';

    // Razonamiento de la IA (síntesis explicable a partir de las señales analizadas)
    const reasoningParts = [];
    if (r.structure) {
        const pct = r.structure.completeness_pct;
        const found = r.structure.found;
        const total = r.structure.total;
        const sections = r.structure.sections || [];
        const missing = sections.filter(s => !s.present && s.via !== 'mencion').map(s => s.label);
        const mentioned = sections.filter(s => !s.present && s.via === 'mencion').map(s => s.label);
        let structMsg = `Estructura académica: ${pct}% de completitud (${found}/${total} secciones detectadas).`;
        if (pct >= 85) structMsg += ' La organización del documento es sólida para esta etapa.';
        else if (pct >= 50) structMsg += ' Hay secciones importantes por reforzar o evidenciar con mayor claridad.';
        else structMsg += ' La estructura presenta vacíos relevantes que pueden afectar la evaluación.';
        if (missing.length) structMsg += ` Secciones no detectadas: ${missing.join(', ')}.`;
        if (mentioned.length) structMsg += ` Secciones mencionadas pero sin encabezado: ${mentioned.join(', ')}.`;
        reasoningParts.push(structMsg);
    } else {
        reasoningParts.push('No fue posible evaluar la estructura con suficiente evidencia textual extraída del documento; la conclusión se apoya en las demás señales disponibles.');
    }
    if (simAvailable) {
        let simMsg = `Similitud con otras tesis: nivel ${sim.label} (${sim.max_percent}%).`;
        if (sim.label === 'Alta') simMsg += ' Se recomienda revisar coincidencias temáticas o textuales con trabajos previos.';
        else if (sim.label === 'Media') simMsg += ' Existen coincidencias moderadas; conviene verificar la originalidad de los apartados afines.';
        else simMsg += ' No se observan coincidencias relevantes en el corpus comparado.';
        reasoningParts.push(simMsg);
    } else {
        reasoningParts.push('No hay tesis disponibles como referencia; no es posible estimar la similitud.');
    }
    if (referenceExamples.length) {
        reasoningParts.push(
            `Ejemplos comparativos seleccionados: ${referenceExamples.map(example =>
                `${example.category_label} (${example.status})`
            ).join(' y ')}. Esta comparación es orientativa y no reentrena el modelo.`
        );
    }
    if (pred && pred.probability_approval != null) {
        const feats = pred.features || {};
        let predMsg = `Predicción estimada: ${pred.probability_approval}% de probabilidad de aprobación.`;
        const factors = [];
        if (feats.num_observations != null) factors.push(`${feats.num_observations} observación(es) registrada(s)`);
        if (feats.days_elapsed != null) factors.push(`${feats.days_elapsed} día(s) transcurridos`);
        if (factors.length) predMsg += ` Factores considerados: ${factors.join(' · ')}.`;
        predMsg += isGood
            ? ' El perfil actual sugiere un avance favorable, sujeto a la revisión experta del jurado.'
            : ' El perfil actual sugiere riesgo de observaciones; se recomienda atender los puntos críticos antes del dictamen.';
        reasoningParts.push(predMsg);
    }
    if (r.stage_analysis && r.stage_analysis.focus) {
        let stageMsg = `Enfoque de la etapa (${r.stage_analysis.focus}): el análisis prioriza los criterios propios de esta fase.`;
        if (Array.isArray(r.stage_analysis.criteria) && r.stage_analysis.criteria.length) {
            stageMsg += ` Criterios clave: ${r.stage_analysis.criteria.join(', ')}.`;
        }
        reasoningParts.push(stageMsg);
    }
    const reasoningHtml = reasoningParts.length ? `
        <section class="alert alert-info" style="margin-bottom:1rem;align-items:flex-start">
            <i data-lucide="brain" width="18" height="18"></i>
            <div style="min-width:0">
                <p class="font-bold" style="margin-bottom:.35rem">Razonamiento de la IA</p>
                <ul class="stack-xs" style="margin:0;padding-left:1rem;list-style:disc">
                    ${reasoningParts.map(p => `<li style="font-size:.8125rem;line-height:1.45">${UI.escapeHTML(p)}</li>`).join('')}
                </ul>
            </div>
        </section>` : '';

    return `
        ${stageBadge ? `<div style="margin-bottom:.75rem">${stageBadge}</div>` : ''}
        ${warnings}
        ${reasoningHtml}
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
                            ${hasApprovalProbability ? `${approvalProbability}%` : '—'}
                        </span>
                        <span class="badge ${predictionTone}">
                            ${UI.escapeHTML(predictionLabel)}
                        </span>
                    </div>
                    <p class="text-muted" style="font-size:.6875rem;margin-top:.25rem">
                        Observaciones registradas: ${pred.features ? pred.features.num_observations : '—'}
                        · Días transcurridos: ${pred.features ? pred.features.days_elapsed : '—'}
                    </p>
                    ${predictionModelHint ? `
                        <p class="text-amber-700" style="font-size:.6875rem;margin-top:.25rem">
                            ${UI.escapeHTML(predictionModelHint)}
                        </p>` : ''}
                </div>
                <div>
                    <div class="section-title" style="font-size:.8125rem;margin-bottom:.5rem">
                        <i data-lucide="scan-search" width="15" height="15"></i>
                        Similitud con otras tesis
                    </div>
                    <div class="row gap-2" style="align-items:center">
                        <span class="badge ${simTone}">${simAvailable
                            ? `${sim.max_percent}% · ${UI.escapeHTML(sim.label)}`
                            : 'Sin datos'}</span>
                    </div>
                    <ul class="stack-xs" style="margin-top:.5rem">${matches}</ul>
                    ${referenceExamplesHtml}
                </div>
            </div>
        </div>
        <section class="rounded-lg border border-slate-200 p-3" style="margin-top:1rem">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Buscar ejemplos para comparar
            </h4>
            <p class="text-xs text-muted mb-2">
                Busca tesis aprobadas/sustentadas o observadas/rechazadas que estén disponibles para tu rol.
                Se puede comparar un ejemplo de cada tipo; esto no reentrena el modelo.
            </p>
            <div class="row gap-2">
                <input id="aiReferenceSearchInput" type="search" class="input flex-1"
                       maxlength="100" placeholder="Título, código o término">
                <button id="aiReferenceSearchButton" type="button" class="btn btn-outline btn-sm">Buscar</button>
            </div>
            <ul id="aiReferenceSearchResults" class="stack-xs" style="margin-top:.5rem"></ul>
            <ul id="aiReferenceSelected" class="stack-xs" style="margin-top:.5rem"></ul>
            <button id="aiReferenceApplyButton" type="button" class="btn btn-primary btn-sm"
                    style="margin-top:.5rem" disabled>
                Comparar ejemplos en esta revisión
            </button>
        </section>
        ${stageBlock}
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
