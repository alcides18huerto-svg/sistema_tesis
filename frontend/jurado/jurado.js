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
    BORRADOR: { order: 1, label: '2. Borrador', fullLabel: 'Borrador de Tesis', days: 15, mode: 'observations', icon: 'book-open' },
    SUSTENTACION: { order: 2, label: '3. Sustentación', fullLabel: 'Sustentación', days: 15, mode: 'rubric', icon: 'presentation' },
};
const STAGE_KEYS = Object.keys(STAGES);

/** Plazo normativo único: 15 días hábiles (sábados/domingos/feriados excluidos). */
const DEADLINE_DAYS = 15;

/** Contador visible de días hábiles restantes, derivado del semáforo del backend. */
function juryDeadlineInfo(thesis, stageCfg) {
    const rawLight = (thesis && thesis.traffic_light) || {};
    const light = typeof rawLight === 'object' ? rawLight : {};
    const total = (stageCfg && stageCfg.days) || DEADLINE_DAYS;
    const value = light.remaining_days;
    const remaining = (value === null || value === undefined) ? null : Math.max(0, Number(value) || 0);
    const isOverdue = !!light.is_overdue || light.state === 'VENCIDO' || light.color === 'VENCIDO';
    const elapsed = remaining === null ? null : Math.max(0, total - remaining);
    let tone = 'success', badge = 'badge-success';
    if (isOverdue) { tone = 'danger'; badge = 'badge-danger'; }
    else if (remaining !== null && remaining <= 5) { tone = 'warning'; badge = 'badge-warning'; }
    return {
        total, remaining, elapsed, isOverdue, tone, badge,
        label: remaining === null
            ? 'Sin plazo asignado'
            : isOverdue
                ? `Plazo vencido · ${total} días hábiles cumplidos`
                : `${remaining} / ${total} días hábiles restantes`,
        progress: remaining === null ? 0 : Math.min(100, Math.round(((total - remaining) / total) * 100)),
    };
}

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
const JuryState = { theses: [], filtered: [] };

document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Detección de vista
    if (document.getElementById('juradoThesesList')) initJuryList();
    if (document.getElementById('thesisTitle')) loadThesisDetail();
    if (document.getElementById('evalExpId')) initEvaluationView();
    if (document.getElementById('aiReviewBtn')) initAiReview();
});

/* ===================================================================== */
/* Bandeja de entrada                                                    */
/* ===================================================================== */

function initJuryList() {
    const search = document.getElementById('searchInput');
    const filter = document.getElementById('statusFilter');
    const stageFilter = document.getElementById('stageFilter');

    // Los enlaces del menú "Etapa 1/2/3" llegan con ?stage=...
    const stageFromUrl = (new URLSearchParams(window.location.search).get('stage') || '').toUpperCase();
    if (stageFromUrl && stageFilter
        && Array.from(stageFilter.options).some(o => o.value === stageFromUrl)) {
        stageFilter.value = stageFromUrl;
    }

    loadAssignedTheses();

    if (search) search.addEventListener('input', applyJuryFilters);
    if (filter) filter.addEventListener('change', applyJuryFilters);
    if (stageFilter) stageFilter.addEventListener('change', applyJuryFilters);
}

async function loadAssignedTheses() {
    const tbody = document.getElementById('juradoThesesList');
    if (!tbody) return;

    const data = await (window.services?.theses?.list() || api.get('/theses/'));

    if (!Array.isArray(data)) {
        tbody.innerHTML = renderRowMessage('No se pudieron cargar los expedientes.', 'danger');
        UI.notify('No se pudieron cargar los expedientes asignados.', 'error');
        return;
    }

    JuryState.theses = data;
    updateJuryKpis();
    applyJuryFilters();
}

/** Aplica el texto de búsqueda, filtro de estado y filtro de etapa. */
function applyJuryFilters() {
    const term = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const status = document.getElementById('statusFilter')?.value || '';
    const stageF = (document.getElementById('stageFilter')?.value || '').toUpperCase();

    JuryState.filtered = JuryState.theses.filter(t => {
        const matchesTerm = !term
            || String(t.author || '').toLowerCase().includes(term)
            || String(t.title || '').toLowerCase().includes(term);
        const matchesStatus = !status || (t.status || 'EN_REVISION') === status;
        const matchesStage = !stageF || UI.currentStage(t) === stageF;
        return matchesTerm && matchesStatus && matchesStage;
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
        const stage = UI.currentStage(t);
        const stageCfg = STAGES[stage] || STAGES.PROYECTO;
        const days = juryDeadlineInfo(t, stageCfg);
        const code = UI.expedienteCode(t);
        const evalDone = ['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(t.my_evaluation_status);
        const stageBadge = renderStageBadge(stage);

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
            <td>${stageBadge}</td>
            <td>${evalDone ? UI.statusBadge('REVISADO') : UI.statusBadge(t.status)}</td>
            <td>
                <div class="deadline-cell">
                    <span class="badge ${days.badge}">
                        <i data-lucide="clock"></i> ${UI.escapeHTML(days.label)}
                    </span>
                    <div class="progress is-${days.tone}"><span style="width:${days.progress}%"></span></div>
                    <span class="text-muted" style="font-size:.7rem">Plazo normativo: ${days.total} días hábiles</span>
                </div>
            </td>
            <td class="col-actions is-wrap">
                <button type="button" onclick="openAiModalForThesis('${encodeURIComponent(t.id)}', '${UI.escapeAttr(t.title || '')}', '${UI.escapeAttr(t.author || '')}', '${UI.escapeAttr(stage)}')"
                        class="btn btn-outline btn-sm !text-indigo-600 !border-indigo-200 hover:!bg-indigo-50 font-medium"
                        title="Revisar estructura y predicción con IA">
                    <i data-lucide="sparkles" width="14" height="14"></i>
                    <span>IA</span>
                </button>
                <a href="detalle.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(stage)}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="14" height="14"></i>
                    <span>Detalle</span>
                </a>
                <!-- Las DOS acciones (Detalle + Evaluar) permanecen siempre
                     disponibles, también al 100%. Si el dictamen ya está
                     registrado, "Evaluar" abre la vista en solo lectura. -->
                <a href="evaluacion.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(stage)}"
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

/** Badge visual para la etapa actual. */
function renderStageBadge(stage) {
    const cfg = STAGES[stage] || STAGES.PROYECTO;
    const tones = { PROYECTO: 'badge-primary', BORRADOR: 'badge-warning', SUSTENTACION: 'badge-success' };
    const tone = tones[stage] || 'badge-neutral';
    return `<span class="badge ${tone}"><i data-lucide="${cfg.icon}" width="12" height="12"></i> ${UI.escapeHTML(cfg.label)}</span>`;
}

function updateJuryKpis() {
    const total = JuryState.theses.length;
    const atRisk = JuryState.theses.filter(t => {
        const info = juryDeadlineInfo(t, STAGES[UI.currentStage(t)] || STAGES.PROYECTO);
        return info.remaining !== null && (info.remaining <= 5 || info.isOverdue);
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
    return `<tr><td colspan="6" class="text-center" style="padding:2.5rem;color:${color}">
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
    const thesis = await (window.services?.theses?.get(id) || api.get(`/theses/${id}?stage=${activeStage}`));

    if (!thesis || thesis.error || !thesis.title) {
        setText('thesisTitle', 'No se pudo cargar el expediente');
        UI.notify('No se pudo cargar el expediente solicitado.', 'error');
        return;
    }

    renderThesisHeader(thesis);
    renderThesisMeta(thesis);
    renderStageTabs(thesis, activeStage);
    renderJuries(thesis.juries || []);
    await renderThesisDocument(thesis);
    renderVersionComparison(thesis, activeStage);

    UI.refreshIcons();
}



function renderStageTabs(thesis, activeStage) {
    const container = document.getElementById('stageTabs');
    if (!container) return;
    const currentStage = UI.currentStage(thesis);
    const currentOrder = STAGES[currentStage]?.order ?? 0;

    container.innerHTML = STAGE_KEYS.map(key => {
        const cfg = STAGES[key];
        const isActive = key === activeStage;
        const isFuture = cfg.order > currentOrder;
        const isCompleted = cfg.order < currentOrder;
        const cls = isActive ? 'stage-tab active' : isFuture ? 'stage-tab disabled' : 'stage-tab';
        const icon = isCompleted ? 'check-circle-2' : cfg.icon;
        const href = isFuture ? '#' : `detalle.php?id=${thesis.id}&stage=${key}`;

        return `<a href="${href}" class="${cls}" ${isFuture ? 'onclick="return false" aria-disabled="true"' : ''}>
                    <i data-lucide="${icon}" width="16" height="16"></i>
                    <span>${UI.escapeHTML(cfg.fullLabel)}</span>
                    ${isCompleted ? '<span class="badge badge-success" style="font-size:.6rem">✓</span>' : ''}
                </a>`;
    }).join('');
}

function renderThesisHeader(t) {
    setText('thesisTitle', t.title || 'Detalle del expediente');
    setText('thesisExpId', UI.expedienteCode(t));
    setText('thesisAuthorName', t.author || 'No disponible');
    setText('thesisStudentCode', t.student_code || 'No disponible');

    const stage = getActiveStage() || UI.currentStage(t);
    ['evalLinkHeader', 'evalLinkBtn'].forEach(elId => {
        const el = document.getElementById(elId);
        if (el) el.href = `evaluacion.php?id=${encodeURIComponent(t.id)}&stage=${stage}`;
    });
}

function renderThesisMeta(t) {
    const badge = document.getElementById('thesisStatusBadge');
    if (badge) badge.innerHTML = UI.statusBadge(t.status);

    setText('thesisSubmissionDate', UI.formatDateTime(t.submission_date));

    const stage = getActiveStage() || UI.currentStage(t);
    const stageCfg = STAGES[stage] || STAGES.PROYECTO;

    // Plazo restante (dinámico por etapa)
    const light = UI.normalizeTrafficLight(t.traffic_light);
    const dl = UI.deadlineState(light.remaining_days, stageCfg.days);

    setText('thesisDeadlineText', dl.label);

    const bar = document.getElementById('thesisDeadlineBar');
    if (bar) {
        bar.className = `progress is-${dl.tone}`;
        const fill = bar.querySelector('span');
        if (fill) fill.style.width = `${dl.progress}%`;
    }

    // Mostrar etapa actual
    const stageInfo = document.getElementById('thesisCurrentStage');
    if (stageInfo) stageInfo.innerHTML = renderStageBadge(UI.currentStage(t));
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

        const juryStatusBadge = j.status === 'ACEPTADO'
            ? '<span class="badge badge-success shrink-0" title="Aceptación de participación registrada"><i data-lucide="check" width="10" height="10"></i> Aceptado</span>'
            : (j.status === 'RECHAZADO'
                ? '<span class="badge badge-danger shrink-0">Rechazado</span>'
                : '<span class="badge badge-warning shrink-0" title="Pendiente de confirmar participación">Asignado</span>');

        return `
        <li class="list-item">
            <div class="row gap-2 min-w-0">
                <i data-lucide="user-check" width="16" height="16" style="color:var(--c-slate-500);flex-shrink:0"></i>
                <div class="min-w-0">
                    <p class="truncate text-xs font-bold" style="color:var(--c-slate-800)">
                        ${UI.escapeHTML(j.teacher_name || j.jury_name || 'Jurado no disponible')}
                    </p>
                    <span class="text-muted" style="font-size:.6875rem">${UI.escapeHTML(j.role || 'Jurado')}</span>
                </div>
            </div>
            <div class="row gap-1.5 shrink-0 items-center">
                ${juryStatusBadge}
                <span class="badge ${tone}">${UI.escapeHTML(status)}</span>
            </div>
        </li>`;
    }).join('');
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
/** Compara la versión observada con la versión corregida del tesista. */
function renderVersionComparison(thesis, stage) {
    const panel = document.getElementById('versionComparePanel');
    const body = document.getElementById('versionCompareBody');
    if (!panel || !body) return;

    const pairs = {
        PROYECTO: [
            { original: 'PROYECTO', corregida: 'PROYECTO_CORREGIDO', label: 'Proyecto de tesis' },
        ],
        BORRADOR: [
            { original: 'BORRADOR', corregida: 'BORRADOR_CORREGIDO', label: 'Borrador de tesis' },
        ],
        SUSTENTACION: [],
    };
    const config = pairs[stage] || [];
    if (!config.length) { panel.classList.add('hidden'); return; }

    const docs = Array.isArray(thesis.documents) ? thesis.documents : [];
    const findDoc = (type) => docs.find(d => String(d.type || '').toUpperCase() === type);
    const card = (doc, title, tone, emptyHint) => {
        if (!doc) {
            return `<div class="panel" style="border:1px dashed var(--border-soft);background:var(--c-slate-50)">
                <div class="card-body stack-xs">
                    <p class="badge ${tone}">${UI.escapeHTML(title)}</p>
                    <p class="text-muted" style="font-size:.8rem">${UI.escapeHTML(emptyHint)}</p>
                </div></div>`;
        }
        const url = `../proxy.php?path=${encodeURIComponent('/api/documents/file/' + doc.id)}&download=1`;
        return `<div class="panel" style="border:1px solid var(--border-soft)">
            <div class="card-body stack-xs">
                <p class="badge ${tone}">${UI.escapeHTML(title)}</p>
                <p class="font-semibold truncate" style="font-size:.8125rem" title="${UI.escapeAttr(doc.name || '')}">
                    ${UI.escapeHTML(doc.name || 'Documento')}
                </p>
                <p class="text-muted" style="font-size:.7rem">${UI.escapeHTML(doc.uploaded_at || '')}</p>
                <a href="${url}" target="_blank" class="btn btn-outline btn-sm">
                    <i data-lucide="external-link" width="13" height="13"></i><span>Abrir / descargar</span>
                </a>
            </div></div>`;
    };

    body.innerHTML = config.map(pair => {
        const original = findDoc(pair.original);
        const corregida = findDoc(pair.corregida);
        return `
            <div class="space-y-3">
                <div class="row-between">
                    <p class="section-title">${UI.escapeHTML(pair.label)}</p>
                    <span class="badge ${thesis.stage_status === 'OBSERVADO' ? 'badge-warning' : 'badge-neutral'}">
                        ${UI.escapeHTML(thesis.stage_status || 'EN_REVISION')}
                    </span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${card(original, 'Versión original', 'badge-neutral', 'No se registró la versión original.')}
                    ${card(corregida, 'Versión corregida', 'badge-success', 'El tesista aún no presenta la versión subsanada.')}
                </div>
            </div>`;
    }).join('');

    panel.classList.remove('hidden');
    UI.refreshIcons();
}

async function prepareDocumentLink(elementId, documentId, asDownload) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const suffix = asDownload ? '?download=1' : '';

    try {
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
const EvaluationState = { thesisId: null, evaluation: null, stage: null, signedReportId: null };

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

    const thesis = await (window.services?.theses?.get(id) || api.get(`/theses/${id}`));
    if (thesis && !thesis.error) {
        setText('evalExpId', UI.expedienteCode(thesis));
        setText('evalAuthorName', thesis.author || 'No disponible');

        // Mostrar la etapa en el encabezado
        const resolvedStage = EvaluationState.stage || UI.currentStage(thesis);
        EvaluationState.stage = resolvedStage;
        const stageCfg = STAGES[resolvedStage] || STAGES.PROYECTO;

        const stageLabel = document.getElementById('evalStageLabel');
        if (stageLabel) stageLabel.innerHTML = renderStageBadge(resolvedStage);

        const stageTitle = document.getElementById('evalStageTitle');
        if (stageTitle) stageTitle.textContent = `Dictamen — ${stageCfg.fullLabel}`;

        const docLink = document.getElementById('evalDocLink');
        if (docLink) docLink.href = `detalle.php?id=${encodeURIComponent(thesis.id)}&stage=${resolvedStage}`;

        // Adaptar interfaz según etapa
        adaptEvaluationUI(resolvedStage, thesis);
    }

    const resolvedStage = EvaluationState.stage || 'PROYECTO';
    await resolvePendingEvaluation(id, resolvedStage);
    await loadExistingSignedReport(resolvedStage);

    document.getElementById('btnSubmitEval')?.addEventListener('click', submitDictamen);
    document.getElementById('signedReportFile')?.addEventListener('change', uploadSignedStageReport);
    document.getElementById('juryTemplateBtn')?.addEventListener('click', downloadJuryReportTemplate);

    UI.refreshIcons();
}

/** Adapta la interfaz según la etapa: rúbrica para SUSTENTACION e informe firmado en todas las etapas. */
function adaptEvaluationUI(stage, thesis) {
    const rubricPanel = document.getElementById('rubricPanel');
    const schedulePanel = document.getElementById('defenseSchedulePanel');
    const grid = document.querySelector('.jury-eval-grid');
    const stageCfg = STAGES[stage] || STAGES.PROYECTO;

    // Rúbrica y cronograma solo en Sustentación.
    if (stageCfg.mode === 'rubric') {
        rubricPanel?.classList.remove('hidden');
        renderDefenseSchedule(thesis);
        schedulePanel?.classList.remove('hidden');
        grid?.classList.add('has-rubric');
    } else {
        rubricPanel?.classList.add('hidden');
        schedulePanel?.classList.add('hidden');
        grid?.classList.remove('has-rubric');
    }

    // Veredicto diferenciado por etapa.
    const verdictLabels = {
        PROYECTO: { approve: 'Aprobado', observe: 'Observado', reject: 'Rechazado' },
        BORRADOR: { approve: 'Apto para sustentación', observe: 'Observado', reject: null },
        SUSTENTACION: { approve: 'Aprobado', observe: 'Observado', reject: 'Rechazado' },
    };
    const labels = verdictLabels[stage] || verdictLabels.PROYECTO;
    const setText = (id, value) => { const el = document.getElementById(id); if (el && value) el.textContent = value; };
    setText('lblAprobado', labels.approve);
    setText('lblObservado', labels.observe);
    setText('lblRechazado', labels.reject);
    const rejectCard = document.getElementById('cardRechazado');
    const rejectRadio = document.querySelector('input[name="result"][value="RECHAZADO"]');
    if (rejectCard) rejectCard.classList.toggle('hidden', !labels.reject);
    if (rejectRadio) {
        rejectRadio.disabled = !labels.reject;
        if (!labels.reject && rejectRadio.checked) {
            document.querySelector('input[name="result"][value="OBSERVADO"]').checked = true;
        }
    }

    // El comentario es obligatorio cuando el dictamen es "Observado".
    const commentsLabel = document.getElementById('commentsLabel');
    const commentsHint = document.getElementById('commentsRequiredHint');
    if (commentsLabel) commentsLabel.textContent = 'Comentarios generales';
    if (commentsHint) {
        commentsHint.textContent = '(obligatorio si el dictamen es Observado)';
        commentsHint.classList.add('text-danger');
    }

    // Modo lectura si la etapa ya fue superada.
    const currentStage = UI.currentStage(thesis);
    const currentOrder = STAGES[currentStage]?.order ?? 0;
    const evalOrder = STAGES[stage]?.order ?? 0;
    if (evalOrder < currentOrder) {
        UI.notify('Esta etapa ya fue completada. Visualización en modo lectura.', 'info');
        disableEvaluationForm(true);
    }
}

/** Muestra fecha, hora, modalidad y aula/enlace de la sustentación. */
function renderDefenseSchedule(thesis) {
    const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value || '—';
    };
    set('defenseDateText', thesis && thesis.defense_date
        ? String(thesis.defense_date).replace('T', ' ') : 'Sin programar');
    set('defenseModalityText', thesis && thesis.defense_modality || '—');
    set('defenseLocationText', thesis && thesis.defense_location || '—');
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
    const button = document.getElementById('btnSubmitEval');
    if (button) button.disabled = disabled;
    const add = document.getElementById('addObsBtn');
    if (add) add.disabled = disabled;
    // Disable rubric inputs too
    document.querySelectorAll('.rubric-input').forEach(el => { el.disabled = disabled; });
    const comments = document.getElementById('comments');
    if (comments) comments.disabled = disabled;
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

async function loadExistingSignedReport(stage) {
    const docs = await api.get(`/documents/thesis/${encodeURIComponent(EvaluationState.thesisId)}`);
    if (!Array.isArray(docs)) return;
    const tag = `jurado ${EvaluationState.evaluation?.jury_id} ${stage}`.toLowerCase();
    const report = docs.find(d => String(d.type || '').toUpperCase() === 'INFORME_JURADO'
        && String(d.file_name || d.name || '').toLowerCase().includes(tag));
    if (report) {
        EvaluationState.signedReportId = report.id;
        const status = document.getElementById('signedReportStatus');
        if (status) status.textContent = `PDF firmado adjunto: ${report.file_name || report.name}`;
    }
}

/** Descarga la plantilla Word del informe (compartida por todas las etapas). */
async function downloadJuryReportTemplate() {
    const button = document.getElementById('juryTemplateBtn');
    let token = (typeof getCachedToken === 'function') ? getCachedToken() : null;
    if (!token && typeof getApiToken === 'function') token = await getApiToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    UI.setLoading(button, true, 'Descargando…');
    try {
        const res = await fetch(
            typeof getApiEndpointUrl === 'function'
                ? getApiEndpointUrl('/documents/jury-report-template')
                : `${API_BASE_URL}/api/documents/jury-report-template`,
            { headers }
        );
        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            UI.notify(error.error || 'No se pudo descargar la plantilla Word.', 'error');
            return;
        }

        const url = URL.createObjectURL(await res.blob());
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
        UI.setLoading(button, false);
    }
}

async function uploadSignedStageReport() {
    const fileInput = document.getElementById('signedReportFile');
    const status = document.getElementById('signedReportStatus');
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) || file.type && file.type !== 'application/pdf') {
        UI.notify('El informe firmado debe ser un archivo PDF.', 'error');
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

    const button = fileInput;
    UI.setLoading(button, true, 'Subiendo PDF…');
    const response = await api.request('/documents/upload', { method: 'POST', body: formData });
    UI.setLoading(button, false);
    if (!response || response.error || !response.document) {
        UI.notify((response && response.error) || 'No se pudo subir el informe firmado.', 'error');
        return;
    }
    EvaluationState.signedReportId = response.document.id;
    if (status) status.textContent = `PDF firmado adjunto: ${response.document.name}`;
    UI.notify('Informe PDF firmado enviado a Secretaría.', 'success');
}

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
    const stage = EvaluationState.stage || 'PROYECTO';
    const stageCfg = STAGES[stage] || STAGES.PROYECTO;

    // "Observado" exige motivación: comentario u observación registrada.
    const commentsCheck = document.getElementById('comments');
    const hasComments = !!(commentsCheck && commentsCheck.value.trim());
    const hasObservations = document.querySelectorAll('#obsList li[data-observation-id]').length > 0;
    if (result === 'OBSERVADO' && !hasComments && !hasObservations) {
        UI.notify('Debe registrar un comentario o una observación para dictaminar como Observado.', 'error');
        commentsCheck?.focus();
        return;
    }

    const confirmed = window.confirm(
        `¿Confirma registrar el dictamen como "${result}" para la etapa "${stageCfg.fullLabel}"?\nEsta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    const button = document.getElementById('btnSubmitEval');
    if (result !== 'OBSERVADO' && !EvaluationState.signedReportId) {
        UI.notify('Adjunte el informe PDF firmado antes de aprobar o rechazar la etapa.', 'error');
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

    const response = await api.post(
        `/evaluations/${EvaluationState.evaluation.id}/complete`,
        payload
    );

    UI.setLoading(button, false);

    if (response && response.error) {
        UI.notify(`No se pudo registrar el dictamen: ${response.error}`, 'error');
        return;
    }

    UI.notify(`Dictamen "${result}" registrado exitosamente para ${stageCfg.fullLabel}.`, 'success');

    disableEvaluationForm(true);
    setTimeout(() => { window.location.href = 'listado.php'; }, 1200);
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
        modalSubtitle.textContent = `Tesista: ${authorName || 'No especificado'} · Etapa: ${stageCfg.fullLabel} · Análisis de estructura, similitud y predicción`;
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
    UI.refreshIcons();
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

    // Stage badge
    const stageBadge = r.stage ? renderStageBadge(r.stage) : '';

    // Razonamiento de la IA (síntesis explicable a partir de las señales analizadas)
    const reasoningParts = [];
    if (r.structure) {
        const pct = r.structure.completeness_pct;
        const found = r.structure.found;
        const total = r.structure.total;
        const missing = (r.structure.sections || []).filter(s => !s.present).map(s => s.label);
        let structMsg = `Estructura académica: ${pct}% de completitud (${found}/${total} secciones detectadas).`;
        if (pct >= 85) structMsg += ' La organización del documento es sólida para esta etapa.';
        else if (pct >= 50) structMsg += ' Hay secciones importantes por reforzar o evidenciar con mayor claridad.';
        else structMsg += ' La estructura presenta vacíos relevantes que pueden afectar la evaluación.';
        if (missing.length) structMsg += ` Secciones no detectadas: ${missing.join(', ')}.`;
        reasoningParts.push(structMsg);
    } else {
        reasoningParts.push('No fue posible evaluar la estructura con suficiente evidencia textual extraída del documento; la conclusión se apoya en las demás señales disponibles.');
    }
    if (sim) {
        let simMsg = `Similitud con otras tesis: nivel ${sim.label} (${sim.max_percent}%).`;
        if (sim.label === 'Alta') simMsg += ' Se recomienda revisar coincidencias temáticas o textuales con trabajos previos.';
        else if (sim.label === 'Media') simMsg += ' Existen coincidencias moderadas; conviene verificar la originalidad de los apartados afines.';
        else simMsg += ' No se observan coincidencias relevantes en el corpus comparado.';
        reasoningParts.push(simMsg);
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
