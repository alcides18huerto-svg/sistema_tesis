/**
 * Módulo Estudiante — Estado, seguimiento y mesa de partes.
 * ---------------------------------------------------------
 * La vista se detecta por los elementos presentes en el DOM. La presentación
 * delega en UI (js/ui.js) y las notificaciones usan toasts, no alert().
 *
 * Depende de: js/api.js, js/ui.js, js/auth.js.
 */
'use strict';

/** Número de días hábiles del plazo normativo. */
const PLAZO_DIAS_HABILES = 15;

document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Vista: dashboard
    if (document.getElementById('studentDocsList') || document.getElementById('studentStatusBannerTitle')) {
        loadStudentDashboard();
    }

    // Vista: seguimiento
    if (document.getElementById('timelineContainer') || document.getElementById('expedienteCodeTitle')) {
        loadStudentSeguimiento();
    }

    // Vista: mesa de partes
    if (document.getElementById('requestForm')) {
        initRequestForm();
    }

    // Vista: historial de solicitudes y revisiones
    if (document.getElementById('historyList')) {
        initHistoryView();
    }
});

/* ===================================================================== */
/* Dashboard                                                             */
/* ===================================================================== */

async function loadStudentDashboard() {
    const docsList   = document.getElementById('studentDocsList');
    const juriesList = document.getElementById('studentJuriesList');
    const bannerTitle = document.getElementById('studentStatusBannerTitle');
    const bannerDesc  = document.getElementById('studentStatusBannerDesc');
    const accent      = document.getElementById('statusAccent');

    const theses = await api.get('/theses/');
    const current = (Array.isArray(theses) && theses.length) ? theses[0] : null;

    if (!current) {
        if (bannerTitle) bannerTitle.textContent = 'Sin registro';
        if (bannerDesc) {
            bannerDesc.textContent = 'Aún no tienes una solicitud de tesis registrada. '
                + 'Puedes enviar tu primera solicitud desde Mesa de Partes.';
        }
        if (accent) accent.className = 'absolute inset-y-0 left-0 w-1.5 bg-slate-300';
        UI.emptyState(docsList, 'folder-open', 'No hay documentos registrados',
                      'Cuando Secretaría suba el documento oficial aparecerá aquí.');
        UI.emptyState(juriesList, 'users-2', 'No hay jurados designados',
                      'La terna se asigna al iniciar el periodo de revisión.');
        return;
    }

    const statusText = (current.status || 'EN_REVISION').replace(/_/g, ' ');
    const expCode = UI.expedientCode(current.id);

    if (bannerTitle) bannerTitle.textContent = statusText;
    if (bannerDesc) {
        bannerDesc.innerHTML = `Tu expediente <strong class="text-slate-800 font-semibold">`
            + `${UI.escapeHTML(expCode)}</strong> se encuentra en estado `
            + `<strong class="text-slate-800 font-semibold">${UI.escapeHTML(statusText)}</strong>.`;
    }
    if (accent) accent.className = `absolute inset-y-0 left-0 w-1.5 ${accentForStatus(current.status)}`;

    // Una sola consulta al detalle sirve para documentos y jurados.
    const detailed = await api.get(`/theses/${current.id}`);

    renderStudentDocuments(docsList, (detailed && detailed.documents) || []);
    renderStudentJuries(juriesList, (detailed && detailed.juries) || []);

    UI.refreshIcons();
}

function renderStudentDocuments(list, documents) {
    if (!list) return;

    if (!documents.length) {
        UI.emptyState(list, 'file-text', 'Aún no se ha cargado el documento oficial',
                      'Secretaría lo publicará al validar tu solicitud.');
        return;
    }

    list.innerHTML = documents.map(doc => {
        const ext = (doc.extension || (doc.file_name || '').split('.').pop() || '').toLowerCase();
        const isFolder = ext === 'zip';
        return `
        <li class="list-item">
            <div class="flex items-center gap-3 min-w-0">
                <i data-lucide="${isFolder ? 'folder' : 'file-text'}"
                   class="w-4 h-4 shrink-0 ${isFolder ? 'text-amber-600' : 'text-blue-600'}"></i>
                <span class="truncate text-xs font-semibold text-slate-700"
                      title="${UI.escapeAttr(doc.file_name)}">
                    ${UI.escapeHTML(doc.file_name)}
                </span>
            </div>
            <span class="badge badge-primary shrink-0">
                ${UI.escapeHTML(isFolder ? 'CARPETA' : ext.toUpperCase())}
            </span>
        </li>`;
    }).join('');
}

function renderStudentJuries(list, juries) {
    if (!list) return;

    if (!juries.length) {
        UI.emptyState(list, 'users-2', 'No hay jurados designados',
                      'La terna se asigna al iniciar el periodo de revisión.');
        return;
    }

    list.innerHTML = juries.map(jury => {
        const status = (jury.evaluation_status || 'PENDIENTE').toUpperCase();
        const approved = status === 'APROBADO';
        return `
        <li class="list-item">
            <div class="flex items-center gap-3 min-w-0">
                <div class="avatar avatar-slate">
                    ${UI.escapeHTML(UI.initials(jury.teacher_name || 'Docente'))}
                </div>
                <div class="min-w-0">
                    <p class="truncate text-xs font-bold text-slate-800">
                        ${UI.escapeHTML(jury.teacher_name || 'Docente')}
                    </p>
                    <span class="text-[10px] text-slate-400 font-medium">
                        ${UI.escapeHTML(jury.role || 'Jurado')}
                    </span>
                </div>
            </div>
            <span class="badge ${approved ? 'badge-success' : 'badge-warning'} shrink-0">
                <i data-lucide="${approved ? 'check' : 'clock'}" class="w-3 h-3"></i>
                ${UI.escapeHTML(status)}
            </span>
        </li>`;
    }).join('');
}

/** Color del acento lateral según el estado del expediente. */
function accentForStatus(status) {
    return {
        APROBADO: 'bg-emerald-500',
        OBSERVADO: 'bg-amber-500',
        RECHAZADO: 'bg-red-500',
        EN_REVISION: 'bg-blue-500',
        REGISTRADO: 'bg-slate-400'
    }[status] || 'bg-amber-500';
}

/* ===================================================================== */
/* Seguimiento                                                           */
/* ===================================================================== */

async function loadStudentSeguimiento() {
    const codeTitleEl = document.getElementById('expedienteCodeTitle');
    const badgeEl     = document.getElementById('expedienteStatusBadge');
    const percentEl   = document.getElementById('generalProgressPercent');
    const barEl       = document.getElementById('generalProgressBar');
    const timelineEl  = document.getElementById('timelineContainer');
    const daysEl      = document.getElementById('remainingDaysVal');
    const approvedValEl = document.getElementById('approvedJuriesVal');
    const approvedBarEl = document.getElementById('approvedJuriesBar');

    const theses = await api.get('/theses/');
    const thesis = (Array.isArray(theses) && theses.length) ? theses[0] : null;

    if (!thesis) {
        if (codeTitleEl) codeTitleEl.textContent = 'No hay expedientes activos registrados.';
        if (badgeEl) badgeEl.outerHTML = '<span id="expedienteStatusBadge" class="badge badge-neutral">Sin expediente</span>';
        UI.emptyState(timelineEl, 'file-search', 'Aún no hay seguimiento',
                      'Registra tu solicitud en Mesa de Partes para iniciar el trámite.');
        return;
    }

    const expCode = UI.expedientCode(thesis.id);
    const statusText = (thesis.status || 'EN_REVISION').replace(/_/g, ' ');

    if (codeTitleEl) {
        codeTitleEl.innerHTML = `Expediente <span class="font-semibold text-slate-700">`
            + `${UI.escapeHTML(expCode)}</span> · "${UI.escapeHTML(thesis.title)}"`;
    }

    const badgeTone = {
        APROBADO: 'badge-success',
        RECHAZADO: 'badge-danger',
        OBSERVADO: 'badge-warning',
        EN_REVISION: 'badge-primary'
    }[thesis.status] || 'badge-neutral';

    if (badgeEl) {
        badgeEl.className = `badge ${badgeTone} shrink-0`;
        badgeEl.innerHTML = `<span class="status-dot"></span> ${UI.escapeHTML(statusText)}`;
    }

    // Métricas
    const detailed = await api.get(`/theses/${thesis.id}`);
    const juries = (detailed && Array.isArray(detailed.juries)) ? detailed.juries : [];
    const approvedCount = juries.filter(
        j => String(j.evaluation_status || '').toUpperCase() === 'APROBADO'
    ).length;
    const totalJuries = juries.length || 3;

    let progressPct = 0;
    if (thesis.status === 'APROBADO') progressPct = 100;
    else if (thesis.status === 'EN_REVISION' && totalJuries) {
        progressPct = Math.round((approvedCount / totalJuries) * 100);
    }

    if (percentEl) percentEl.textContent = progressPct + '%';
    if (barEl) barEl.style.width = progressPct + '%';

    if (approvedValEl) {
        approvedValEl.innerHTML = `${approvedCount}<span class="text-2xl font-bold text-slate-300">/${totalJuries}</span>`;
    }
    if (approvedBarEl) {
        approvedBarEl.style.width = ((approvedCount / totalJuries) * 100) + '%';
    }

    const light = UI.normalizeTrafficLight(thesis.traffic_light);
    const days = light.remaining_days === null ? PLAZO_DIAS_HABILES : light.remaining_days;
    if (daysEl) {
        daysEl.textContent = days;
        daysEl.className = `text-5xl font-black my-2 ${
            days <= 2 ? 'text-red-600' : days <= 5 ? 'text-amber-500' : 'text-emerald-600'}`;
    }

    renderTimeline(timelineEl, thesis, days);
    UI.refreshIcons();
}

function renderTimeline(container, thesis, days) {
    if (!container) return;

    const submittedAt = UI.formatDate(thesis.submission_date);
    const st = thesis.status || 'EN_REVISION';
    const reviewDone = ['APROBADO', 'RECHAZADO'].includes(st);
    const finalMeta = { APROBADO: 'Aprobado', RECHAZADO: 'Rechazado' }[st] || 'Pendiente';

    const steps = [
        { title: 'Solicitud enviada por el estudiante', meta: submittedAt, state: 'done',
          desc: 'Solicitud de trámite recibida oficialmente.' },
        { title: 'Carga oficial de tesis por Secretaría', meta: submittedAt, state: 'done',
          desc: 'Secretaría validó los requisitos y cargó el documento oficial.' },
        { title: 'Jurados asignados', meta: 'Plazo vigente', state: 'done',
          desc: 'Se designó la terna de jurados evaluadores.' },
        { title: `En revisión (${PLAZO_DIAS_HABILES} días hábiles)`,
          meta: reviewDone ? 'Completada' : `${days} días restantes`,
          state: reviewDone ? 'done' : 'current',
          desc: reviewDone
              ? 'Los jurados completaron la evaluación de la tesis.'
              : `Los jurados están evaluando la tesis. Restan ${days} días hábiles.` },
        { title: 'Dictamen final', meta: reviewDone ? finalMeta : 'Pendiente',
          state: reviewDone ? 'done' : 'pending',
          desc: reviewDone
              ? `Dictamen emitido: ${finalMeta.toLowerCase()}.`
              : 'Aprobación o envío de observaciones.' }
    ];

    container.innerHTML = `<ul class="stack">${steps.map(step => `
        <li class="flex gap-3">
            <span class="shrink-0 mt-1">${timelineDot(step.state)}</span>
            <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-xs sm:text-sm font-bold ${
                        step.state === 'pending' ? 'text-slate-400'
                        : step.state === 'current' ? 'text-amber-700'
                        : 'text-slate-900'}">${UI.escapeHTML(step.title)}</p>
                    <span class="text-[11px] font-medium text-slate-400">${UI.escapeHTML(step.meta)}</span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">${UI.escapeHTML(step.desc)}</p>
            </div>
        </li>`).join('')}</ul>`;
}

function timelineDot(state) {
    if (state === 'done') {
        return '<span class="flex w-4 h-4 rounded-full bg-emerald-500 items-center justify-center">'
             + '<i data-lucide="check" class="w-2.5 h-2.5 text-white"></i></span>';
    }
    if (state === 'current') {
        return '<span class="flex w-4 h-4 rounded-full bg-amber-500 items-center justify-center">'
             + '<span class="w-1.5 h-1.5 rounded-full bg-white"></span></span>';
    }
    return '<span class="block w-4 h-4 rounded-full bg-slate-200"></span>';
}

/* ===================================================================== */
/* Mesa de partes                                                        */
/* ===================================================================== */

function initRequestForm() {
    const codeInput = document.getElementById('studentCodeInput');

    // El código real se obtiene del backend; el del email es solo respaldo visual.
    const session = UI.session();
    if (codeInput && session && session.email) {
        codeInput.value = session.email.split('@')[0].toUpperCase();
    }
    api.get('/auth/me').then(me => {
        if (codeInput && me && me.student_code) {
            codeInput.value = me.student_code;
        }
    }).catch(() => {});

    setupRequestDropZone();
    document.getElementById('requestForm').addEventListener('submit', submitRequest);
}

/** Máximo permitido para el PDF de la solicitud (igual que el backend: 20 MB). */
const REQUEST_PDF_MAX_MB = 20;

/** Zona de arrastre para adjuntar el PDF de la tesis. */
function setupRequestDropZone() {
    const dropZone = document.getElementById('studentDropZone');
    const fileInput = document.getElementById('reqPdfInput');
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
        if (files.length) applyRequestFile(files[0], fileInput);
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) applyRequestFile(fileInput.files[0], fileInput);
    });
}

/** Solo se acepta el PDF de la tesis: valida extensión y tamaño. */
function applyRequestFile(file, fileInput) {
    const dropZone = document.getElementById('studentDropZone');
    const nameDisplay = document.getElementById('reqFileName');
    const textEl = document.getElementById('reqFileNameText');

    const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
    const reject = (message) => {
        UI.notify(message, 'error');
        fileInput.value = '';
        nameDisplay?.classList.add('hidden');
        dropZone?.classList.remove('is-filled');
    };

    if (!isPdf) {
        reject('Formato no permitido. El documento de tesis debe estar en PDF.');
        return;
    }
    if (file.size > REQUEST_PDF_MAX_MB * 1024 * 1024) {
        reject(`El archivo excede el límite de ${REQUEST_PDF_MAX_MB} MB permitido.`);
        return;
    }

    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    if (textEl) textEl.textContent = `PDF seleccionado: ${file.name} (${sizeMb} MB)`;
    nameDisplay?.classList.remove('hidden');
    dropZone?.classList.add('is-filled');
    UI.refreshIcons();
}

async function submitRequest(event) {
    event.preventDefault();

    const button = document.getElementById('submitRequestBtn');
    const title = document.getElementById('reqTitle')?.value.trim();
    const studentCode = document.getElementById('studentCodeInput')?.value.trim();
    const fut = document.getElementById('reqFut')?.value.trim();
    const fileInput = document.getElementById('reqPdfInput');
    const pdfFile = (fileInput && fileInput.files.length) ? fileInput.files[0] : null;

    if (!title) { UI.notify('Ingrese el título de la tesis.', 'error'); return; }
    if (!studentCode) { UI.notify('No se pudo determinar su código universitario.', 'error'); return; }
    if (!fut) { UI.notify('Ingrese el número de recibo o FUT.', 'error'); return; }
    if (!pdfFile) { UI.notify('Adjunte el documento de la tesis en PDF.', 'error'); return; }
    if (!/\.pdf$/i.test(pdfFile.name) && pdfFile.type !== 'application/pdf') {
        UI.notify('El documento de la tesis debe ser un archivo PDF.', 'error');
        return;
    }

    UI.setLoading(button, true, 'Enviando…');

    // 1) Registra la solicitud. El asesor y la terna los designa Secretaría.
    const response = await api.post('/theses/', {
        title,
        student_code: studentCode,
        expediente_code: fut
    });

    if (!response || response.error || !response.id) {
        UI.setLoading(button, false);
        UI.notify(`No se pudo registrar la solicitud: ${(response && response.error) || 'respuesta inválida'}`, 'error');
        return;
    }

    // 2) Adjunta el PDF a la solicitud recién creada.
    const formData = new FormData();
    formData.append('file', pdfFile);
    formData.append('thesis_id', response.id);
    formData.append('name', pdfFile.name);
    formData.append('type', 'PDF_TESIS');

    const uploaded = await api.request('/documents/upload', { method: 'POST', body: formData });

    UI.setLoading(button, false);

    if (!uploaded || uploaded.error) {
        UI.notify('La solicitud se registró, pero el PDF no se pudo adjuntar: '
            + `${(uploaded && uploaded.error) || 'error desconocido'}. Reintente desde la solicitud.`, 'error');
        return;
    }

    UI.notify('Solicitud y PDF enviados correctamente. Secretaría la revisará.', 'success');
    setTimeout(() => { window.location.href = 'dashboard.php'; }, 1400);
}

/* ===================================================================== */
/* Historial de solicitudes y revisiones                                 */
/* ===================================================================== */

/** Datos del historial cargados desde GET /theses/history. */
let historyData = null;
let historySelectionId = null;

const HISTORY_STATUS_LABELS = {
    REGISTRADO: 'Registrado',
    EN_REVISION: 'En revisión',
    APROBADO: 'Aprobado',
    RECHAZADO: 'Rechazado',
    OBSERVADO: 'Observado'
};
const HISTORY_STATUS_BADGES = {
    REGISTRADO: 'badge-primary',
    EN_REVISION: 'badge-warning',
    APROBADO: 'badge-success',
    RECHAZADO: 'badge-danger',
    OBSERVADO: 'badge-warning'
};
const REVIEW_STATUS_LABELS = {
    PENDIENTE: 'Pendiente',
    EN_CURSO: 'En curso',
    APROBADO: 'Aprobado',
    OBSERVADO: 'Observado',
    RECHAZADO: 'Rechazado',
    SIN_EVALUACION: 'Sin evaluación'
};
const REVIEW_STATUS_BADGES = {
    PENDIENTE: 'badge-neutral',
    EN_CURSO: 'badge-primary',
    APROBADO: 'badge-success',
    OBSERVADO: 'badge-warning',
    RECHAZADO: 'badge-danger',
    SIN_EVALUACION: 'badge-neutral'
};
const JURY_ROLE_LABELS = {
    PRESIDENTE: 'Presidente',
    SECRETARIO: 'Secretario',
    VOCAL: 'Vocal',
    ASESOR: 'Asesor (auxiliar)',
    AUDITOR: 'Auditor'
};

function initHistoryView() {
    document.getElementById('historyRefreshBtn')?.addEventListener('click', () => loadStudentHistory());
    document.getElementById('historyStatusFilter')?.addEventListener('change', () => {
        renderHistoryList();
    });
    loadStudentHistory();
}

function historyStatusBadge(status) {
    const key = String(status || '').toUpperCase();
    return `<span class="badge ${HISTORY_STATUS_BADGES[key] || 'badge-neutral'}">
        <span class="status-dot"></span> ${UI.escapeHTML(HISTORY_STATUS_LABELS[key] || key || '—')}
    </span>`;
}

async function loadStudentHistory() {
    const list = document.getElementById('historyList');
    if (list) {
        list.innerHTML = '<p class="text-xs text-slate-400 text-center py-4"><span class="spinner"></span> Cargando historial…</p>';
    }

    const data = await api.get('/theses/history');

    if (!data || data.error) {
        const message = (data && data.error) || 'No se pudo cargar el historial';
        if (list) {
            UI.emptyState(list, 'alert-triangle', 'No se pudo cargar el historial', message);
        }
        UI.notify(message, 'error');
        return;
    }

    historyData = data;

    const totals = (data.theses || []).reduce((acc, t) => {
        acc.approved += (t.summary && t.summary.approved) || 0;
        acc.observations += (t.summary && t.summary.observations) || 0;
        return acc;
    }, { approved: 0, observations: 0 });

    setTextContent('historyTotal', data.total ?? 0);
    setTextContent('historyApproved', totals.approved);
    setTextContent('historyObservations', totals.observations);
    setTextContent('historyCount', data.total ?? 0);

    // Selecciona la solicitud actual (o la primera) para mostrar su detalle.
    const keep = historySelectionId
        && (data.theses || []).some(t => String(t.id) === String(historySelectionId));
    historySelectionId = keep ? historySelectionId : (data.current ? data.current.id : null);

    renderHistoryList();
    if (historySelectionId) renderHistoryDetail(historySelectionId);

    UI.refreshIcons();
}

function setTextContent(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function renderHistoryList() {
    const list = document.getElementById('historyList');
    if (!list || !historyData) return;

    const filter = document.getElementById('historyStatusFilter')?.value || '';
    const theses = (historyData.theses || []).filter(t => !filter || t.status === filter);

    if (!theses.length) {
        UI.emptyState(
            list, 'folder-open',
            (historyData.theses || []).length ? 'Sin solicitudes con ese estado' : 'Aún no has enviado solicitudes',
            (historyData.theses || []).length
                ? 'Cambie el filtro de estado para ver otras solicitudes.'
                : 'Envíe su primera solicitud desde Mesa de Partes Virtual.'
        );
        return;
    }

    list.innerHTML = theses.map(t => {
        const active = String(t.id) === String(historySelectionId);
        const summary = t.summary || {};
        return `
        <button type="button" data-thesis-id="${t.id}"
                class="w-full text-left rounded-lg border p-3 transition-colors
                       ${active ? 'border-blue-300 bg-blue-50/60' : 'border-slate-200 hover:bg-slate-50'}">
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                    <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        ${UI.escapeHTML(UI.expedientCode(t.id))}
                    </p>
                    <p class="truncate text-sm font-bold text-slate-800">${UI.escapeHTML(t.title)}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5">
                        Enviada: ${UI.escapeHTML(UI.formatDateTime(t.submission_date))}
                        · ${summary.total_juries || 0} jurados
                        · ${summary.observations || 0} observación(es)
                    </p>
                </div>
                ${historyStatusBadge(t.status)}
            </div>
        </button>`;
    }).join('');

    list.querySelectorAll('[data-thesis-id]').forEach(button => {
        button.addEventListener('click', () => {
            historySelectionId = button.dataset.thesisId;
            renderHistoryList();
            renderHistoryDetail(historySelectionId);
        });
    });
}

function findHistoryThesis(id) {
    return (historyData?.theses || []).find(t => String(t.id) === String(id)) || null;
}

function renderHistoryDetail(id) {
    const thesis = findHistoryThesis(id);
    const container = document.getElementById('historyDetail');
    if (!container) return;

    if (!thesis) {
        container.classList.add('hidden');
        return;
    }
    container.classList.remove('hidden');

    const summary = thesis.summary || {};

    setTextContent('hdExpediente', UI.expedientCode(thesis.id));
    setTextContent('hdTitle', thesis.title || '—');
    const meta = document.getElementById('hdMeta');
    if (meta) {
        meta.textContent = `Enviada: ${UI.formatDateTime(thesis.submission_date)}`;
    }
    const statusEl = document.getElementById('hdStatus');
    if (statusEl) {
        statusEl.className = `badge ${HISTORY_STATUS_BADGES[thesis.status] || 'badge-neutral'} shrink-0`;
        statusEl.innerHTML = `<span class="status-dot"></span> `
            + UI.escapeHTML(HISTORY_STATUS_LABELS[thesis.status] || thesis.status || '—');
    }

    setTextContent('hdTotalJuries', summary.total_juries ?? 0);
    setTextContent('hdApproved', summary.approved ?? 0);
    setTextContent('hdPending', summary.pending ?? 0);
    setTextContent('hdObservations', summary.observations ?? 0);

    const pct = Number(summary.progress_pct) || 0;
    setTextContent('hdProgressPct', `${pct}%`);
    const bar = document.getElementById('hdProgressBar');
    if (bar) bar.style.width = `${pct}%`;

    renderHistoryDocuments(thesis.documents || []);
    renderHistoryReviews(thesis.reviews || [], summary);
    renderHistoryObservations(thesis.observations || []);
    renderHistoryTimeline(thesis.timeline || []);

    UI.refreshIcons();
}

function renderHistoryDocuments(documents) {
    const list = document.getElementById('hdDocuments');
    if (!list) return;

    if (!documents.length) {
        list.innerHTML = '<li class="text-xs text-slate-400">Sin documentos adjuntos.</li>';
        return;
    }

    list.innerHTML = documents.map(doc => `
        <li class="list-item">
            <div class="flex items-center gap-3 min-w-0">
                <i data-lucide="${doc.extension === 'pdf' ? 'file-text' : 'file'}"
                   class="w-4 h-4 shrink-0 text-blue-600"></i>
                <div class="min-w-0">
                    <p class="truncate text-xs font-semibold text-slate-700">${UI.escapeHTML(doc.name)}</p>
                    <span class="text-[10px] text-slate-400">
                        ${UI.escapeHTML(doc.type_label)} · ${UI.escapeHTML(UI.formatDateTime(doc.uploaded_at))}
                    </span>
                </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm shrink-0"
                    onclick="downloadDocument(${doc.id})">
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
                <span>Descargar</span>
            </button>
        </li>`).join('');
}

function renderHistoryReviews(reviews, summary) {
    const container = document.getElementById('hdReviews');
    const hint = document.getElementById('hdReviewsHint');
    if (hint) {
        hint.textContent = reviews.length
            ? `${summary.approved || 0} aprobadas de ${reviews.length}`
            : '';
    }
    if (!container) return;

    if (!reviews.length) {
        UI.emptyState(container, 'users-2', 'Sin jurados asignados',
            'Secretaría designará la terna al validar su solicitud.');
        return;
    }

    container.innerHTML = reviews.map(r => {
        const status = String(r.status || '').toUpperCase();
        const done = ['APROBADO', 'OBSERVADO', 'RECHAZADO'].includes(status);
        const light = r.traffic_light;
        const days = r.days_remaining;
        return `
        <div class="rounded-lg border border-slate-200 p-3">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="avatar avatar-slate">${UI.escapeHTML(UI.initials(r.teacher_name || 'D'))}</div>
                    <div class="min-w-0">
                        <p class="truncate text-xs font-bold text-slate-800">${UI.escapeHTML(r.teacher_name)}</p>
                        <span class="text-[10px] font-medium text-slate-400">
                            ${UI.escapeHTML(JURY_ROLE_LABELS[r.role] || r.role || 'Jurado')}
                            · ${UI.escapeHTML(r.category || '')}
                        </span>
                    </div>
                </div>
                <span class="badge ${REVIEW_STATUS_BADGES[status] || 'badge-neutral'} shrink-0">
                    ${UI.escapeHTML(REVIEW_STATUS_LABELS[status] || status)}
                </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2.5 text-[11px] text-slate-500">
                <span><strong class="text-slate-600">Asignado:</strong>
                    ${UI.escapeHTML(UI.formatDateTime(r.assigned_date))}</span>
                <span><strong class="text-slate-600">Vence:</strong>
                    ${UI.escapeHTML(UI.formatDateTime(r.due_date))}</span>
                <span><strong class="text-slate-600">Dictamen:</strong>
                    ${UI.escapeHTML(done ? UI.formatDateTime(r.completed_date) : 'pendiente')}</span>
            </div>

            ${(!done && days !== null && days !== undefined)
                ? `<p class="text-[11px] mt-1.5 font-semibold ${days <= 2 ? 'text-red-600' : days <= 5 ? 'text-amber-600' : 'text-emerald-600'}">
                       ${light ? UI.escapeHTML(light.badge || '') + ' · ' : ''}${days} día(s) hábil(es) restantes
                   </p>`
                : ''}

            ${(r.observations || []).length
                ? `<ul class="mt-2 space-y-1">
                       ${r.observations.map(o => `
                           <li class="text-[11px] text-slate-600 bg-slate-50 rounded px-2 py-1">
                               <span class="font-bold text-slate-700">${UI.escapeHTML(o.status || 'ACTIVA')}</span>
                               ${o.page_number ? ` · pág. ${o.page_number}` : ''} ·
                               ${UI.escapeHTML(o.description)}
                           </li>`).join('')}
                   </ul>`
                : ''}
        </div>`;
    }).join('');
}

function renderHistoryObservations(observations) {
    const list = document.getElementById('hdObservationsList');
    setTextContent('hdObsCount', observations.length);
    if (!list) return;

    if (!observations.length) {
        list.innerHTML = '<li class="text-xs text-slate-400">No hay observaciones registradas.</li>';
        return;
    }

    list.innerHTML = observations.map(o => {
        const active = String(o.status || '').toUpperCase() === 'ACTIVA';
        return `
        <li class="list-item">
            <div class="min-w-0">
                <p class="text-xs text-slate-700">${UI.escapeHTML(o.description)}</p>
                <span class="text-[10px] text-slate-400">
                    ${UI.escapeHTML(UI.formatDateTime(o.created_at))}
                    ${o.page_number ? ` · pág. ${o.page_number}` : ''}
                </span>
            </div>
            <span class="badge ${active ? 'badge-warning' : 'badge-success'} shrink-0">
                ${UI.escapeHTML(o.status || 'ACTIVA')}
            </span>
        </li>`;
    }).join('');
}

/** Descarga el archivo del documento enviando el token JWT (endpoint protegido). */
async function downloadDocument(documentId, fileName) {
    let token = (typeof getCachedToken === 'function') ? getCachedToken() : null;
    if (!token && typeof getApiToken === 'function') token = await getApiToken();

    if (!token) {
        UI.notify('Su sesión no tiene token válido. Vuelva a iniciar sesión.', 'error');
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/documents/file/${documentId}?download=1`,
            { headers: { 'Authorization': `Bearer ${token}` } }
        );
        if (!response.ok) {
            throw new Error(`El servidor respondió ${response.status}`);
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || `documento_${documentId}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        UI.notify(`No se pudo descargar el documento: ${e.message}`, 'error');
    }
}

function renderHistoryTimeline(events) {
    const list = document.getElementById('hdTimeline');
    if (!list) return;

    if (!events.length) {
        list.innerHTML = '<li class="text-xs text-slate-400">Sin movimientos registrados.</li>';
        return;
    }

    list.innerHTML = events.map(e => `
        <li class="flex gap-3">
            <span class="shrink-0 mt-1"><span class="flex w-4 h-4 rounded-full bg-blue-500 items-center justify-center">
                <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
            </span></span>
            <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-xs font-bold text-slate-800">${UI.escapeHTML(e.title)}</p>
                    <span class="text-[11px] text-slate-400">
                        ${e.date ? UI.escapeHTML(UI.formatDateTime(e.date)) : ''}
                    </span>
                </div>
                ${e.detail ? `<p class="text-[11px] text-slate-500">${UI.escapeHTML(e.detail)}</p>` : ''}
            </div>
        </li>`).join('');
}
