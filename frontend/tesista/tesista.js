/**
 * Módulo Tesista — Estado, seguimiento y mesa de partes.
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
    if (document.getElementById('timelineContainer')) {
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

/**
 * Tres módulos (etapas) del procedimiento de tesis para el módulo Tesista.
 * Se corresponden con las tres etapas del flujo de la base de datos:
 * PROYECTO, BORRADOR y SUSTENTACION.
 */
const THESIS_MODULES = [
    {
        n: 1, code: 'PROYECTO', short: 'Proyecto',
        title: 'Elaboración y Aprobación del Proyecto de Tesis',
        desc: 'Registro del proyecto, tesistas, asesor, jurados y resolución de aprobación.',
        icon: 'file-text', color: '#14532d', soft: '#f0fdf4',
        link: 'etapa1-proyecto.php'
    },
    {
        n: 2, code: 'BORRADOR', short: 'Borrador',
        title: 'Presentación y Aprobación del Borrador',
        desc: 'Borrador, evaluación del jurado, control de similitud y validación ética.',
        icon: 'copy', color: '#4f46e5', soft: '#eef2ff',
        link: 'etapa2-borrador.php'
    },
    {
        n: 3, code: 'SUSTENTACION', short: 'Sustentación',
        title: 'Sustentación de Tesis',
        desc: 'Programación de la defensa pública, calificación, acta y trámite de grado.',
        icon: 'award', color: '#15803d', soft: '#f0fdf4',
        link: 'etapa3-sustentacion.php'
    }
];

/**
 * Etapa del módulo (1-3) a partir del `stage` normativo (1-6) del expediente.
 * Los módulos del tesista agrupan las etapas normativas:
 *   1-2 → Proyecto, 3-4 → Borrador, 5-6 → Sustentación.
 * Se refuerza con los hitos ya registrados para no retroceder la vista.
 */
function resolveModuleStage(thesis) {
    const t = thesis || {};
    let stage = parseInt(t.stage, 10);
    if (!stage || stage < 1) stage = 1;

    const status = String(t.status || '').toUpperCase();

    if (status === 'SUSTENTADO') stage = Math.max(stage, 6);
    if (t.repository_status === 'DEPOSITADO') stage = Math.max(stage, 6);
    if (t.defense_result && String(t.defense_result).toUpperCase() !== 'PENDIENTE') {
        stage = Math.max(stage, 6);
    }
    if (t.defense_date) stage = Math.max(stage, 5);
    if (t.turnitin_status === 'APROBADO' || t.ethics_approved) stage = Math.max(stage, 4);
    if (status === 'APROBADO') stage = Math.max(stage, 4);

    stage = Math.min(Math.max(stage, 1), 6);
    return Math.min(Math.ceil(stage / 2), THESIS_MODULES.length);
}

/** ¿La tesis ya culminó el proceso (sustentada y/o depositada)? */
function isThesisCompleted(thesis) {
    const t = thesis || {};
    const status = String(t.status || '').toUpperCase();
    return status === 'SUSTENTADO' || t.repository_status === 'DEPOSITADO';
}

/** Texto breve del avance concreto de un módulo. */
function stageDetail(moduleNumber, thesis) {
    const t = thesis || {};

    switch (moduleNumber) {
        case 1: {
            const parts = [];
            if (t.submission_date) parts.push(`Solicitud enviada el ${UI.formatDate(t.submission_date)}`);
            if (t.resolution_number) parts.push(`Resolución ${t.resolution_number}`);
            if (t.advisor_name) parts.push(`Asesor: ${t.advisor_name}`);
            return parts.length
                ? parts.join(' · ')
                : 'Pendiente de registro y aprobación del proyecto.';
        }
        case 2: {
            const juries = Array.isArray(t.juries) ? t.juries : [];
            const approved = juries.filter(
                j => String(j.evaluation_status || '').toUpperCase() === 'APROBADO'
            ).length;
            const parts = [];
            if (juries.length) parts.push(`${approved} de ${juries.length} jurados aprobaron`);
            if (t.turnitin_percentage !== null && t.turnitin_percentage !== undefined) {
                parts.push(`Similitud: ${t.turnitin_percentage}%`);
            }
            if (t.ethics_approved) parts.push('Ética aprobada');
            return parts.length
                ? parts.join(' · ')
                : 'Pendiente de presentación y revisión del borrador.';
        }
        case 3:
            if (String(t.status || '').toUpperCase() === 'SUSTENTADO') {
                return t.defense_result
                    ? `Tesis sustentada · resultado: ${t.defense_result}.`
                    : 'Tesis sustentada y aprobada.';
            }
            if (t.defense_date) return `Sustentación programada: ${UI.formatDateTime(t.defense_date)}`;
            if (t.repository_status === 'DEPOSITADO') {
                return 'Tesis depositada en el repositorio institucional.';
            }
            return 'Pendiente de programación de la sustentación.';
        default:
            return '';
    }
}

/** Frase de "qué sigue" según el módulo actual. */
function nextStepHint(moduleNumber) {
    return {
        1: 'Secretaría validará tu proyecto y designará a tu asesor y jurado.',
        2: 'El jurado revisará tu borrador, se controlará la similitud y se validará la ética.',
        3: 'Se programará la defensa pública y se registrará la calificación en acta.'
    }[moduleNumber] || '';
}

/** Barra superior con los 3 módulos del procedimiento del tesista. */
function renderStageStepper(container, currentModule, completed) {
    if (!container) return;

    container.innerHTML = THESIS_MODULES.map(stage => {
        const state = completed ? 'done'
            : currentModule > 0
                ? (stage.n < currentModule ? 'done'
                    : stage.n === currentModule ? 'current' : 'pending')
                : 'pending';
        const circleStyle = state === 'done'
            ? 'background:#15803d;color:#fff;'
            : state === 'current'
                ? 'background:#14532d;color:#fff;'
                : 'background:#e2e8f0;color:#94a3b8;';
        const labelClass = state === 'pending' ? 'text-slate-400'
            : state === 'current' ? 'text-[#166534]' : 'text-slate-600';
        const inner = state === 'done'
            ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>'
            : String(stage.n);

        return `
        <div class="flex-1 min-w-0 flex flex-col items-center gap-1.5 text-center"
             onclick="window.location.href='${stage.link}'" style="cursor:pointer;"
             title="${UI.escapeHTML(stage.desc)}">
            <span class="flex items-center justify-center rounded-full w-8 h-8 text-[11px] font-bold shrink-0"
                  style="${circleStyle}">${inner}</span>
            <span class="text-[10px] font-semibold leading-none ${labelClass} truncate">
                ${UI.escapeHTML(stage.short)}
            </span>
        </div>`;
    }).join('');
}

/** Tarjetas de los 3 módulos del tesista con enlace y restricción de continuidad. */
function renderModuleCards(container, currentModule, thesis, completed) {
    if (!container) return;

    container.innerHTML = THESIS_MODULES.map(stage => {
        const state = completed ? 'done'
            : stage.n < currentModule ? 'done'
                : stage.n === currentModule ? 'current' : 'pending';
        const blocked = state === 'pending';
        const accent = blocked ? '#cbd5e1' : stage.color;

        const iconBg = blocked ? '#f1f5f9' : stage.soft;
        const iconColor = blocked ? '#94a3b8' : stage.color;
        const detail = stageDetail(stage.n, thesis);
        const expCode = thesis && thesis.expediente_code ? thesis.expediente_code : '—';

        return `
        <article class="card relative overflow-hidden p-6 stage-card"
             ${!blocked ? `onclick="window.location.href='${stage.link}'" style="cursor:pointer;"` : ''}>
            <span class="absolute inset-0 left-0 top-0 bottom-0 w-1.5" style="background:${accent}"></span>
            <div class="flex items-start justify-between gap-4">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 mb-3">
                        <div class="flex items-center justify-center rounded-full w-9 h-9 text-[12px] font-bold shrink-0"
                             style="background:${iconBg};color:${iconColor};">
                            ${stage.n}
                        </div>
                    </div>
                    <h3 class="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                        ${UI.escapeHTML(stage.title)}
                    </h3>
                    <p class="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        ${UI.escapeHTML(detail || stage.desc)}
                    </p>
                    ${blocked ? `
                    <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                        <div class="flex items-start gap-3">
                            <div class="shrink-0 mt-0.5"><i data-lucide="lock" class="w-4 h-4 text-amber-600"></i></div>
                            <div class="min-w-0">
                                <p class="text-[10px] font-semibold text-amber-800">
                                    Bloqueada: completa la etapa anterior
                                </p>
                                <p class="text-[10px] text-amber-700 mt-1">
                                    ${blockedMsg(stage.n)}
                                </p>
                            </div>
                        </div>
                    </div>` : ''}
                </div>
            </div>
            <div class="mt-6 border-t border-slate-100 pt-6 flex items-center justify-between gap-3">
                <span class="text-[10px] font-medium text-slate-500 uppercase tracking-wider">
                    ${UI.escapeHTML(stage.short)}
                </span>
                <span class="text-[10px] font-medium text-slate-500">
                    ${UI.escapeHTML(expCode)}
                </span>
            </div>
        </article>`;
    }).join('');
    UI.refreshIcons();
}

function blockedMsg(n) {
    const prev = n === 3
        ? 'el Borrador de Tesis (Etapa 2)'
        : 'el Proyecto de Tesis (Etapa 1)';
    return 'Debes completar ' + prev + ' y obtener el visto bueno de Secretaría.';
}

async function loadStudentDashboard() {
    const docsList    = document.getElementById('studentDocsList');
    const juriesList  = document.getElementById('studentJuriesList');
    const bannerTitle = document.getElementById('studentStatusBannerTitle');
    const bannerDesc  = document.getElementById('studentStatusBannerDesc');
    const accent      = document.getElementById('statusAccent');
    const stepper     = document.getElementById('stageStepper');
    const greeting    = document.getElementById('studentGreeting');
    const startBtn    = document.getElementById('studentStartBtn');
    const continueBtn = document.getElementById('studentContinueBtn');
    const continueLabel = document.getElementById('studentContinueLabel');

    // Saludo personalizado con la identidad de la sesión PHP.
    const session = UI.session();
    if (greeting && session && session.name) {
        const fullName = String(session.name).replace(/\+/g, ' ').trim().replace(/\s+/g, ' ');
        greeting.textContent = `Hola ${fullName}`;
    }

    const theses = await (window.services?.theses?.list() || api.get('/theses/'));
    const current = (Array.isArray(theses) && theses.length) ? theses[0] : null;

    if (!current) {
        if (bannerTitle) bannerTitle.textContent = 'Sin registro';
        if (bannerDesc) {
            bannerDesc.textContent = 'Aún no tienes una solicitud de tesis registrada. '
                + 'Puedes enviar tu primera solicitud desde Mesa de Partes.';
        }
        if (accent) accent.className = 'absolute inset-y-0 left-0 w-1.5 bg-slate-300';
        if (startBtn) startBtn.classList.remove('hidden');
        if (continueBtn) continueBtn.classList.add('hidden');

        renderStageStepper(stepper, 0);
        UI.emptyState(docsList, 'folder-open', 'No hay documentos registrados',
                      'Cuando Secretaría suba el documento oficial aparecerá aquí.');
        UI.emptyState(juriesList, 'users-2', 'No hay jurados designados',
                      'La terna se asigna al iniciar el periodo de revisión.');
        return;
    }

    // Una sola consulta al detalle sirve para etapas, documentos y jurados.
    const detailed = await (window.services?.theses?.get(current.id) || api.get(`/theses/${current.id}`));
    const thesis = Object.assign({}, current,
        (detailed && !detailed.error) ? detailed : {});

    const currentStage = resolveModuleStage(thesis);
    const stageInfo = THESIS_MODULES[currentStage - 1];
    const completed = isThesisCompleted(thesis);

    if (bannerTitle) {
        bannerTitle.textContent = completed
            ? `Tesis concluida: ${stageInfo.title}`
            : `Etapa ${currentStage}: ${stageInfo.title}`;
    }
    if (bannerDesc) {
        bannerDesc.textContent = completed
            ? 'Tu tesis ya fue sustentada; revisa el acta y la constancia en Seguimiento.'
            : nextStepHint(currentStage);
    }
    if (accent) accent.className = `absolute inset-y-0 left-0 w-1.5 ${accentForStatus(thesis.status)}`;

    // Una sola acción principal: lleva siempre a la etapa que sigue en el procedimiento.
    if (startBtn) startBtn.classList.add('hidden');
    if (continueBtn) {
        continueBtn.classList.remove('hidden');
        continueBtn.href = stageInfo.link;
        if (continueLabel) {
            continueLabel.textContent = completed
                ? 'Ver resultado final'
                : `Ir a Etapa ${currentStage}: ${stageInfo.short}`;
        }
    }

    renderStageStepper(stepper, currentStage, completed);
    renderStudentDocuments(docsList, thesis.documents || []);
    renderStudentJuries(juriesList, thesis.juries || []);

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
                   class="w-4 h-4 shrink-0 ${isFolder ? 'text-amber-600' : 'text-[#14532d]'}"></i>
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
                    ${UI.escapeHTML(UI.initials(jury.teacher_name || 'Jurado'))}
                </div>
                <div class="min-w-0">
                    <p class="truncate text-xs font-bold text-slate-800">
                        ${UI.escapeHTML(jury.teacher_name || 'Jurado')}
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
        EN_REVISION: 'bg-[#15803d]',
        REGISTRADO: 'bg-slate-400'
    }[status] || 'bg-amber-500';
}

/* ===================================================================== */
/* Seguimiento                                                           */
/* ===================================================================== */

async function loadStudentSeguimiento() {
    const badgeEl     = document.getElementById('expedienteStatusBadge');
    const percentEl   = document.getElementById('generalProgressPercent');
    const barEl       = document.getElementById('generalProgressBar');
    const timelineEl  = document.getElementById('timelineContainer');
    const daysEl      = document.getElementById('remainingDaysVal');
    const approvedValEl = document.getElementById('approvedJuriesVal');
    const approvedBarEl = document.getElementById('approvedJuriesBar');

    const theses = await (window.services?.theses?.list() || api.get('/theses/'));
    const thesis = (Array.isArray(theses) && theses.length) ? theses[0] : null;

    if (!thesis) {
        if (badgeEl) badgeEl.outerHTML = '<span id="expedienteStatusBadge" class="badge badge-neutral">Sin expediente</span>';
        UI.emptyState(timelineEl, 'file-search', 'Aún no hay seguimiento', '');
        return;
    }

    const expCode = UI.expedientCode(thesis.id);
    const statusText = (thesis.status || 'EN_REVISION').replace(/_/g, ' ');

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
    const detailed = await (window.services?.theses?.get(thesis.id) || api.get(`/theses/${thesis.id}`));
    const juries = (detailed && Array.isArray(detailed.juries)) ? detailed.juries : [];
    const approvedCount = juries.filter(
        j => String(j.evaluation_status || '').toUpperCase() === 'APROBADO'
    ).length;
    const totalJuries = juries.length || 5;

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
        { title: 'Solicitud enviada por el tesista', meta: submittedAt, state: 'done',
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

/** Máximo permitido por documento (igual que el backend: 150 MB). */
const REQUEST_DOC_MAX_MB = 150;

/** Extensiones aceptadas para los adjuntos de la solicitud. */
const REQUEST_DOC_EXTENSIONS = ['.pdf', '.doc', '.docx'];

/** Extensiones y MIME del PDF de tesis (solo PDF). */
const THESIS_DOC_EXTENSIONS = ['.pdf'];
const THESIS_DOC_MIMES = ['application/pdf'];

const REQUEST_DOC_MIMES = ['application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

/** Adjuntos obligatorios de la solicitud (id dropzone -> tipo backend). */
const REQUEST_DOC_FIELDS = [
    { dropzone: 'dropZoneCarta',  input: 'reqCartaInput',  label: 'cartaFileName',  text: 'cartaFileNameText',  type: 'CARTA_APROBACION', title: 'la carta de aceptación' },
    { dropzone: 'dropZoneBoleta', input: 'reqBoletaInput', label: 'boletaFileName', text: 'boletaFileNameText', type: 'BOLETA_PAGO',      title: 'la boleta de pago' },
    { dropzone: 'dropZoneFut',    input: 'reqFutInput',    label: 'futFileName',    text: 'futFileNameText',    type: 'FUT',              title: 'el FUT' },
    {
        dropzone: 'dropZoneTesis', input: 'reqTesisInput', label: 'tesisFileName', text: 'tesisFileNameText',
        type: 'PDF_TESIS', title: 'el PDF del proyecto de tesis',
        extensions: THESIS_DOC_EXTENSIONS, mimes: THESIS_DOC_MIMES
    },
];

/** Texto legible de las extensiones admitidas por un adjunto. */
function acceptedFormats(field) {
    const extensions = (field && field.extensions) || REQUEST_DOC_EXTENSIONS;
    return extensions.map(ext => ext.replace('.', '').toUpperCase()).join(', ');
}

function isAcceptedRequestDoc(file, field) {
    const extensions = (field && field.extensions) || REQUEST_DOC_EXTENSIONS;
    const mimes = (field && field.mimes) || REQUEST_DOC_MIMES;
    const name = (file.name || '').toLowerCase();
    const byExt = extensions.some(ext => name.endsWith(ext));
    const byMime = mimes.includes(file.type);
    return byExt || byMime;
}

/** Clave de localStorage donde se recuerdan los datos personales del FUT. */
function requestProfileKey(email) {
    return 'unheval.fut.profile.' + (email || 'anon').toLowerCase();
}

/** Rellena los campos de identificación del FUT con los datos disponibles. */
function fillRequestIdentity(session) {
    const codeInput = document.getElementById('studentCodeInput');
    const nameInput = document.getElementById('reqFullName');
    const emailInput = document.getElementById('reqEmail');

    if (emailInput && !emailInput.value && session && session.email) {
        emailInput.value = session.email;
    }
    if (nameInput && !nameInput.value && session && session.name) {
        nameInput.value = session.name;
    }
    if (codeInput && !codeInput.value && session && session.email) {
        codeInput.value = session.email.split('@')[0].toUpperCase();
    }
}

/** Recupera DNI, teléfono y domicilio recordados de envíos anteriores. */
function restoreRequestProfile(email) {
    if (!email) return;
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(requestProfileKey(email)) || 'null');
    } catch (e) {
        saved = null;
    }
    if (!saved) return;
    const values = { reqDni: saved.dni, reqPhone: saved.phone, reqAddress: saved.address };
    Object.entries(values).forEach(([id, value]) => {
        const input = document.getElementById(id);
        if (input && !input.value && value) input.value = value;
    });
}

/** Guarda los datos personales del FUT para el próximo envío. */
function saveRequestProfile(email, values) {
    if (!email) return;
    try {
        localStorage.setItem(requestProfileKey(email), JSON.stringify(values));
    } catch (e) {
        /* Sin almacenamiento disponible: no es un error del formulario. */
    }
}

/** Muestra el campo "especifique" cuando el tipo de usuario es OTROS. */
function setupApplicantTypeSwitch() {
    const otherInput = document.getElementById('reqApplicantTypeOther');
    if (!otherInput) return;
    const sync = () => {
        const selected = document.querySelector('input[name="reqApplicantType"]:checked');
        const isOther = selected && selected.value === 'OTROS';
        otherInput.classList.toggle('hidden', !isOther);
        otherInput.required = isOther;
        if (!isOther) otherInput.value = '';
    };
    document.querySelectorAll('input[name="reqApplicantType"]').forEach(radio => {
        radio.addEventListener('change', sync);
    });
    sync();
}

function initRequestForm() {
    const session = UI.session();
    fillRequestIdentity(session);
    restoreRequestProfile(session && session.email);

    api.get('/auth/me').then(me => {
        if (!me) return;
        const codeInput = document.getElementById('studentCodeInput');
        if (codeInput && me.student_code) {
            codeInput.value = me.student_code;
        }
        const fullName = [me.first_name, me.last_name].filter(Boolean).join(' ').trim();
        fillRequestIdentity({ email: me.email, name: fullName });
        const nameInput = document.getElementById('reqFullName');
        if (nameInput && fullName) nameInput.value = fullName;
        restoreRequestProfile(me.email);
    }).catch(() => {});

    setupApplicantTypeSwitch();
    setupRequestDropZones();
    setupModalitySwitch();
    setupCoauthorLookup();
    document.getElementById('requestForm').addEventListener('submit', submitRequest);
}

/** Muestra/oculta los campos del segundo tesista según la modalidad. */
function setupModalitySwitch() {
    const coauthorBox = document.getElementById('coauthorFields');
    if (!coauthorBox) return;

    document.querySelectorAll('input[name="reqModality"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const grupal = document.querySelector('input[name="reqModality"]:checked')?.value === 'GRUPAL';
            coauthorBox.classList.toggle('hidden', !grupal);
            const codeInput = document.getElementById('coauthorCodeInput');
            const nameInput = document.getElementById('coauthorNameInput');
            if (!grupal) {
                if (codeInput) codeInput.value = '';
                if (nameInput) nameInput.value = '';
            } else if (codeInput) {
                codeInput.focus();
            }
        });
    });
}

/** Al escribir el código del coprotagonista, muestra su nombre real (feedback). */
function setupCoauthorLookup() {
    const codeInput = document.getElementById('coauthorCodeInput');
    const nameInput = document.getElementById('coauthorNameInput');
    if (!codeInput || !nameInput) return;

    let timer = null;
    codeInput.addEventListener('input', () => {
        clearTimeout(timer);
        const value = codeInput.value.trim();
        nameInput.value = '';
        if (!value) return;
        timer = setTimeout(async () => {
            const students = await (window.services?.users?.students() || api.get('/users/students'));
            if (!Array.isArray(students)) return;
            const found = students.find(
                s => (s.student_code || '').toUpperCase() === value.toUpperCase()
            );
            nameInput.value = found ? found.name : '';
        }, 400);
    });
}

/** Zonas de arrastre de los cuatro adjuntos obligatorios. */
function setupRequestDropZones() {
    for (const field of REQUEST_DOC_FIELDS) {
        const dropZone = document.getElementById(field.dropzone);
        const fileInput = document.getElementById(field.input);
        if (!dropZone || !fileInput) continue;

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
            if (files.length) {
                fileInput.files = files;
                applyRequestFile(files[0], fileInput, field);
            }
        });

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length) applyRequestFile(fileInput.files[0], fileInput, field);
        });
    }
}

/** Valida y muestra un adjunto (PDF/DOC/DOCX, máximo 150 MB). */
function applyRequestFile(file, fileInput, field) {
    const dropZone = document.getElementById(field.dropzone);
    const nameDisplay = document.getElementById(field.label);
    const textEl = document.getElementById(field.text);

    const reject = (message) => {
        UI.notify(message, 'error');
        fileInput.value = '';
        nameDisplay?.classList.add('hidden');
        dropZone?.classList.remove('is-filled');
    };

    if (!isAcceptedRequestDoc(file, field)) {
        reject(`Formato no permitido para ${field.title}. Use ${acceptedFormats(field)}.`);
        return;
    }
    if (file.size > REQUEST_DOC_MAX_MB * 1024 * 1024) {
        reject(`El archivo excede el límite de ${REQUEST_DOC_MAX_MB} MB permitido.`);
        return;
    }

    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    if (textEl) textEl.textContent = `Archivo seleccionado: ${file.name} (${sizeMb} MB)`;
    nameDisplay?.classList.remove('hidden');
    dropZone?.classList.add('is-filled');
    UI.refreshIcons();
}

async function submitRequest(event) {
    event.preventDefault();

    const button = document.getElementById('submitRequestBtn');
    const title = document.getElementById('reqTitle')?.value.trim();
    const studentCode = document.getElementById('studentCodeInput')?.value.trim();
    const modality = document.querySelector('input[name="reqModality"]:checked')?.value || 'INDIVIDUAL';
    const coauthorCode = document.getElementById('coauthorCodeInput')?.value.trim() || '';

    // Datos del FUT
    const solicito = document.getElementById('reqSolicito')?.value.trim() || '';
    const authority = document.getElementById('reqAuthority')?.value.trim() || '';
    const fullName = document.getElementById('reqFullName')?.value.trim() || '';
    const applicantType = document.querySelector('input[name="reqApplicantType"]:checked')?.value || '';
    const applicantTypeOther = document.getElementById('reqApplicantTypeOther')?.value.trim() || '';
    const dni = document.getElementById('reqDni')?.value.trim() || '';
    const phone = document.getElementById('reqPhone')?.value.trim() || '';
    const address = document.getElementById('reqAddress')?.value.trim() || '';
    const email = document.getElementById('reqEmail')?.value.trim() || '';
    const grounds = document.getElementById('reqNotes')?.value.trim() || '';
    const placeDate = document.getElementById('reqPlaceDate')?.value.trim() || '';
    const signatureName = document.getElementById('reqSignatureName')?.value.trim() || '';
    const declared = !!document.getElementById('reqDeclaration')?.checked;

    // ── Validaciones previas al envío ──────────────────────────────────
    if (!solicito) { UI.notify('Indique el trámite que solicita (casilla 1).', 'error'); return; }
    if (!authority) { UI.notify('Seleccione la autoridad a quien se dirige (casilla 2).', 'error'); return; }
    if (!fullName) { UI.notify('Complete sus nombres y apellidos (casilla 3).', 'error'); return; }
    if (!applicantType) { UI.notify('Seleccione el tipo de usuario (casilla 4).', 'error'); return; }
    if (applicantType === 'OTROS' && !applicantTypeOther) {
        UI.notify('Especifique el tipo de usuario (casilla 4).', 'error'); return;
    }
    if (!/^\d{8}$/.test(dni)) { UI.notify('Ingrese un DNI válido de 8 dígitos (casilla 5).', 'error'); return; }
    if (phone.replace(/\D/g, '').length < 6) {
        UI.notify('Ingrese un teléfono o celular válido (casilla 6).', 'error'); return;
    }
    if (!address) { UI.notify('Ingrese su domicilio (casilla 7).', 'error'); return; }
    if (!email) { UI.notify('No se pudo determinar su correo electrónico (casilla 8).', 'error'); return; }
    if (!grounds) { UI.notify('Exponga el fundamento de su pedido (casilla 9).', 'error'); return; }
    if (!title) { UI.notify('Ingrese el título de la tesis.', 'error'); return; }
    if (!studentCode) { UI.notify('No se pudo determinar su código universitario.', 'error'); return; }
    if (modality === 'GRUPAL' && !coauthorCode) {
        UI.notify('Indique el código del segundo tesista o cambie la modalidad a individual.', 'error');
        return;
    }
    if (modality === 'GRUPAL' && coauthorCode.toUpperCase() === studentCode.toUpperCase()) {
        UI.notify('El segundo tesista no puede ser usted mismo.', 'error');
        return;
    }

    const attached = [];
    for (const field of REQUEST_DOC_FIELDS) {
        const input = document.getElementById(field.input);
        const file = (input && input.files.length) ? input.files[0] : null;
        if (!file) {
            UI.notify(`Adjunte ${field.title} antes de enviar la solicitud.`, 'error');
            return;
        }
        if (!isAcceptedRequestDoc(file, field)) {
            UI.notify(`El formato de ${field.title} no es válido. Use ${acceptedFormats(field)}.`, 'error');
            return;
        }
        if (file.size > REQUEST_DOC_MAX_MB * 1024 * 1024) {
            UI.notify(`${field.title} supera el límite de ${REQUEST_DOC_MAX_MB} MB.`, 'error');
            return;
        }
        attached.push({ file, field });
    }

    if (!placeDate) { UI.notify('Indique el lugar y la fecha (casilla 11).', 'error'); return; }
    if (!signatureName) { UI.notify('Escriba su nombre como firma del usuario (casilla 12).', 'error'); return; }
    if (!declared) {
        UI.notify('Debe aceptar la declaración jurada para enviar la solicitud.', 'error'); return;
    }

    // Obtener información de los jurados y su aceptación
    let juryAcceptedCount = 0;
    let juryPendingCount = 0;
    let juryAcceptedNames = [];
    let juryPendingNames = [];

    try {
        const thesisData = await api.get(`/theses/${thesisId}`);
        const juries = Array.isArray(thesisData.juries) ? thesisData.juries : [];
        juries.forEach(j => {
            const role = (j.role || '').toUpperCase();
            const status = (j.status || '').toUpperCase();
            const teacherName = j.teacher_name || (j.teacher ? (j.teacher.first_name + ' ' + j.teacher.last_name || '').trim() : 'Sin nombre');
            if (status === 'ACEPTADO') {
                juryAcceptedCount++;
                juryAcceptedNames.push(teacherName);
            } else if (status === 'ASIGNADO' || !status) {
                juryPendingCount++;
                juryPendingNames.push(teacherName);
            }
        });
    } catch (e) {
        // Si no se puede obtener la información, continuar sin mostrar detalles
    }

    // Mostrar pantalla de confirmación final
    const attachmentsSummary = attached.map(a => `${a.field.title}: ${a.file.name}`).join(', ');
    const juryInfo = [];
    if (juryAcceptedCount > 0) juryInfo.push(`<span class="text-emerald-600"><strong>${juryAcceptedCount}</strong> jurado(s) aceptado(s): ${juryAcceptedNames.join(', ')}</span>`);
    if (juryPendingCount > 0) juryInfo.push(`<span class="text-amber-600"><strong>${juryPendingCount}</strong> jurado(s) pendiente(s): ${juryPendingNames.join(', ')}</span>`);
    if (juryAcceptedCount === 0 && juryPendingCount === 0) juryInfo.push('<span class="text-slate-500">No se pudo determinar el estado de los jurados</span>');

    const confirmationMsg = `
        <strong>Título:</strong> ${title}<br>
        <strong>Etapa:</strong> ${modality === 'GRUPAL' ? 'Grupal (2 tesistas)' : 'Individual'}<br>
        <strong>Documentos adjuntos:</strong> ${attachmentsSummary}<br>
        <strong>FUT:</strong> ${solicito}<br>
        ${juryInfo.length > 0 ? juryInfo.join('<br>') : ''}<br><br>
        <span class="text-sm text-red-600"><strong>Después del envío no podrá modificar documentos</strong> hasta que Secretaría derive una subsanación.</span>
    `;
    const confirmed = await UI.confirm('Confirmar envío de solicitud', confirmationMsg);
    if (!confirmed) {
        UI.setLoading(button, false);
        return;
    }

    saveRequestProfile(email, { dni, phone, address });

    UI.setLoading(button, true, 'Enviando…');

    // 1) Registra la solicitud con la modalidad indicada.
    const response = await api.post('/theses/', {
        title,
        student_code: studentCode,
        coauthor_student_code: modality === 'GRUPAL' ? coauthorCode : '',
        fut: {
            request: solicito,
            authority,
            applicant_type: applicantType,
            applicant_type_other: applicantType === 'OTROS' ? applicantTypeOther : '',
            dni,
            phone,
            address,
            email,
            grounds,
            place_date: placeDate,
            signature_name: signatureName,
            declaration: declared,
        },
    });

    if (!response || response.error || !response.id) {
        UI.setLoading(button, false);
        UI.notify(`No se pudo registrar la solicitud: ${(response && response.error) || 'respuesta inválida'}`, 'error');
        return;
    }

    // Mostrar constancia de envío
    const thesisId = response.id;
    const submissionDate = new Date().toLocaleString('es-PE', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
    const receiptMsg = `
        <strong>Constancia de envío</strong><br><br>
        <strong>Número de expediente:</strong> EXP-${thesisId}<br>
        <strong>Fecha y hora:</strong> ${submissionDate}<br>
        <strong>Título:</strong> ${title}<br>
        <strong>Documentos registrados:</strong> ${attached.length} documento(s)<br>
        <strong>Etapa actual:</strong> ${modality === 'GRUPAL' ? 'Grupal (2 tesistas)' : 'Individual'}<br>
        <strong>Plazo estimado de revisión:</strong> ${STAGE_DEADLINE_DAYS[modality || 'PROYECTO'] || 15} días hábiles<br><br>
        <span class="text-sm text-slate-500">La solicitud ahora está en revisión por parte del jurado. Puede consultar el estado desde el historial.</span>
    `;
    UI.notify(receiptMsg, 'success');

    // 3) Adjunta los cuatro documentos a la solicitud recién creada.
    const failed = [];
    for (const { file, field } of attached) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('thesis_id', response.id);
        formData.append('name', file.name);
        formData.append('type', field.type);

        const uploaded = await api.request('/documents/upload', { method: 'POST', body: formData });
        if (!uploaded || uploaded.error) {
            failed.push(`${field.title}: ${(uploaded && uploaded.error) || 'error desconocido'}`);
        }
    }

    UI.setLoading(button, false);

    if (failed.length) {
        UI.notify('La solicitud se registró, pero hubo problemas al adjuntar: ' + failed.join(' · ')
            + '. Puede reintentarlo desde la solicitud.', 'error');
        return;
    }

    UI.notify(
        `Solicitud ${modality === 'GRUPAL' ? 'grupal (2 tesistas)' : 'individual'} y adjuntos administrativos enviados correctamente.`,
        'success'
    );
    setTimeout(() => { window.location.href = 'etapa1-proyecto.php'; }, 1400);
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
    EN_RESERVA: 'En reserva',
    SIN_EVALUACION: 'Sin evaluación'
};
const REVIEW_STATUS_BADGES = {
    PENDIENTE: 'badge-neutral',
    EN_CURSO: 'badge-primary',
    APROBADO: 'badge-success',
    OBSERVADO: 'badge-warning',
    RECHAZADO: 'badge-danger',
    EN_RESERVA: 'badge-neutral',
    SIN_EVALUACION: 'badge-neutral'
};
const JURY_ROLE_LABELS = {
    PRESIDENTE: 'Presidente',
    SECRETARIO: 'Secretario',
    VOCAL: 'Vocal',
    ACCESITARIO: 'Accesitario',
    ACCESITARIO_1: 'Accesitario 1',
    ACCESITARIO_2: 'Accesitario 2',
    ASESOR: 'Asesor',
    AUXILIAR: 'Rol legado: auxiliar',
    AUDITOR: 'Rol legado: auditor'
};

function historyJuryRoleLabel(review) {
    const role = String(review?.role || '').toUpperCase();
    if (role !== 'ACCESITARIO') {
        return JURY_ROLE_LABELS[role] || role || 'Jurado';
    }
    const slot = Number(review?.reserve_slot);
    const label = `Accesitario ${slot === 2 ? '2' : '1'}`;
    const effective = String(review?.effective_role || '').toUpperCase();
    if (['PRESIDENTE', 'SECRETARIO', 'VOCAL'].includes(effective)) {
        return `${label} · activo como ${effective.toLowerCase()}`;
    }
    return label;
}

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
                       ${active ? 'border-[#bbf7d0] bg-[#f0fdf4]/60' : 'border-slate-200 hover:bg-slate-50'}">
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

    setTextContent('hdTitle', thesis.title || '—');
    const meta = document.getElementById('hdMeta');
    if (meta) {
        const letter = thesis.letter_number ? ` · Carta N.º ${thesis.letter_number}` : '';
        const modality = thesis.modality === 'GRUPAL' ? ' · Grupal (2 tesistas)' : ' · Individual';
        meta.textContent = `Enviada: ${UI.formatDateTime(thesis.submission_date)}${letter}${modality}`;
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

    renderHistoryMembers(thesis.members || []);
    renderHistoryFut(thesis.fut);
    renderHistoryDocuments(thesis.documents || []);
    renderHistoryReviews(thesis.reviews || [], summary);
    renderHistoryObservations(thesis.observations || []);
    renderHistoryTimeline(thesis.timeline || []);

    UI.refreshIcons();
}

/** Muestra los datos que el tesista declaró en el FUT al enviar la solicitud. */
function renderHistoryFut(fut) {
    const box = document.getElementById('hdFutBox');
    const list = document.getElementById('hdFut');
    const badge = document.getElementById('hdFutDeclaration');
    if (!box || !list) return;

    if (!fut) {
        box.classList.add('hidden');
        return;
    }

    const typeLabels = {
        DOCENTE: 'Docente',
        ADMINISTRATIVO: 'Administrativo',
        ALUMNO: 'Alumno',
        EX_ALUMNO: 'Ex alumno',
        OTROS: 'Otros',
    };
    const type = typeLabels[fut.applicant_type] || fut.applicant_type || '';
    const typeDetail = fut.applicant_type === 'OTROS' && fut.applicant_type_other
        ? `${type} (${fut.applicant_type_other})`
        : type;

    const rows = [
        ['Solicita', fut.request],
        ['Autoridad a quien se dirige', fut.authority],
        ['Tipo de usuario', typeDetail],
        ['DNI', fut.dni],
        ['Teléfono / celular', fut.phone],
        ['Domicilio', fut.address],
        ['Correo electrónico', fut.email],
        ['Fundamento del pedido', fut.grounds],
        ['Lugar y fecha', fut.place_date],
        ['Firma del usuario', fut.signature_name],
    ].filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');

    if (!rows.length) {
        box.classList.add('hidden');
        return;
    }

    list.innerHTML = rows.map(([label, value]) => `
        <div class="min-w-0 ${label === 'Fundamento del pedido' ? 'sm:col-span-2' : ''}">
            <dt class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">${UI.escapeHTML(label)}</dt>
            <dd class="text-xs text-slate-700 break-words">${UI.escapeHTML(value)}</dd>
        </div>`).join('');

    if (badge) badge.classList.toggle('hidden', !fut.declaration);
    box.classList.remove('hidden');
}

/** Tesistas del expediente (individual o grupal). */
function renderHistoryMembers(members) {
    const list = document.getElementById('hdMembers');
    if (!list) return;

    if (!members.length) {
        list.innerHTML = '<li class="text-xs text-slate-400">Sin tesistas registrados.</li>';
        return;
    }

    list.innerHTML = members.map(m => `
        <li class="list-item">
            <span class="badge ${m.position === 1 ? 'badge-primary' : 'badge-neutral'} shrink-0">
                Tesista ${m.position}
            </span>
            <div class="min-w-0">
                <p class="text-sm font-medium text-slate-900 truncate">
                    ${UI.escapeHTML(m.name || m.student_code || '—')}
                </p>
                <p class="text-xs text-slate-500 truncate">
                    ${UI.escapeHTML(m.student_code || '')} · ${UI.escapeHTML(m.school || '')}
                </p>
            </div>
        </li>`).join('');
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
                   class="w-4 h-4 shrink-0 text-[#14532d]"></i>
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
                            ${UI.escapeHTML(historyJuryRoleLabel(r))}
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
        const obsId = o.id || 0;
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
            <input type="text" class="input input-sm observation-correction" 
                   data-obs-id="${obsId}" 
                   placeholder="Corrección realizada"
                   value="${o.correction || ''}">
        </li>`;
    }).join('');
}

/** Descarga el archivo del documento enviando el token JWT (endpoint protegido). */
async function downloadDocument(documentId, fileName) {
    try {
        const blob = await api.getBlob(`/documents/file/${documentId}?download=1`);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || `documento_${documentId}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        UI.notify(`No se pudo descargar el documento: ${e.message || 'Error desconocido'}`, 'error');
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
            <span class="shrink-0 mt-1"><span class="flex w-4 h-4 rounded-full bg-[#15803d] items-center justify-center">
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
