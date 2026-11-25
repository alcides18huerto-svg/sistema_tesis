/**
 * etapa1-proyecto.js — Etapa 1: Proyecto de Tesis (Módulo Tesista).
 * Procedimiento según artículos 31-36 del Reglamento de Grados y Títulos UNHEVAL.
 * Conecta con la API Flask (PostgreSQL) a través de proxy.php.
 */
'use strict';

const Etapa1Proyecto = (() => {
    let thesisId = null;
    let role = 'TESISTA';
    let thesis = null;
    let stage1 = null;

    const STEPS = [
        { n: 1,  title: 'Iniciar sesión',                         type: 'info',  done: true  },
        { n: 2,  title: 'Registrar datos del tesista',            type: 'form',  done: false },
        { n: 3,  title: 'Registrar segundo tesista (si aplica)',  type: 'form',  done: false },
        { n: 4,  title: 'Registrar título propuesto',             type: 'form',  done: false },
        { n: 5,  title: 'Seleccionar asesor propuesto',           type: 'form',  done: false },
        { n: 6,  title: 'Adjuntar carta de aceptación del asesor', type: 'upload',done: false },
        { n: 7,  title: 'Enviar solicitud de designación de asesor', type: 'action', done: false },
        { n: 8,  title: 'Consultar resultado del trámite',        type: 'query', done: false },
        { n: 9,  title: 'Preparar el proyecto (asesor designado)', type: 'info',  done: false },
        { n: 10, title: 'Adjuntar el reporte de similitud',            type: 'upload', done: false },
        { n: 11, title: 'Adjuntar proyecto de tesis digital',     type: 'upload', done: false },
        { n: 12, title: 'Enviar solicitud de revisión y designación del jurado', type: 'action', done: false },
        { n: 13, title: 'Consultar estado de evaluación',         type: 'query', done: false },
        { n: 14, title: 'Levantar observaciones y re-presentar',  type: 'upload', done: false },
        { n: 15, title: 'Consultar resolución de aprobación',     type: 'query', done: false },
    ];

    // Referencia documental de la etapa (la fuente de verdad es stage-documents.js).
    const REQUIRED_DOCS = [
        { key: 'PROYECTO',           label: 'Proyecto de Tesis',              step: 11 },
        { key: 'CARTA_APROBACION',   label: 'Carta del asesor',                step: 6 },
        { key: 'REPORTE_SIMILITUD',  label: 'Reporte de similitud',            step: 10 },
        { key: 'BOLETA_PAGO',        label: 'Comprobante de pago',             step: 11 },
        { key: 'PROYECTO_CORREGIDO', label: 'Proyecto corregido (subsanación)', step: 14 },
        { key: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz de levantamiento',       step: 14 },
    ];

    async function init() {
        const session = UI.session();
        role = (session && session.role) ? session.role : 'TESISTA';

        const flow = await api.get('/stages/my/flow');
        if (flow.error) {
            showNoThesis(flow.error);
            return;
        }

        thesisId = flow.thesis.id;
        thesis = flow.thesis;
        stage1 = flow.stages.find(s => s.order === 1) || flow.stages[0];

        // Cabecera global: stepper de 3 etapas + estado + semáforo de 15 días.
        renderExpedienteHeader(flow);

        // Verificar restricción: etapa 1 siempre está disponible (es la primera)
        renderContinuidad();

        renderMeta(thesis);
        renderProgress(flow.progress_percent, flow.current_stage);
        renderSteps();
        await renderActionPanel();
        renderDocuments();
        renderChecklist();
        renderObservations();
        // El panel de subsanación se inyecta en renderObservations: enlazar
        // sus botones DESPUÉS de insertarlo (antes no existen en el DOM).
        attachActionListeners();
        renderTimeline(flow.events || []);
        renderResolution();
        applyTabs();

        window.UI.refreshIcons();
    }

    async function reload() {
        const flow = await api.get('/stages/my/flow');
        if (flow.error) return;
        thesisId = flow.thesis.id;
        thesis = flow.thesis;
        stage1 = flow.stages.find(s => s.order === 1) || flow.stages[0];
        renderExpedienteHeader(flow);
        renderContinuidad();
        renderMeta(thesis);
        renderProgress(flow.progress_percent, flow.current_stage);
        renderSteps();
        await renderActionPanel();
        renderDocuments();
        renderChecklist();
        renderObservations();
        // El panel de subsanación se inyecta en renderObservations: enlazar
        // sus botones DESPUÉS de insertarlo (antes no existen en el DOM).
        attachActionListeners();
        renderTimeline(flow.events || []);
        renderResolution();
        applyTabs();
    }

    /** Reordena los cards existentes en las 4 pestañas de la etapa. */
    function applyTabs() {
        if (!window.EtapaTabs) return;
        window.EtapaTabs.mount('e1Tabs', {
            docs: ['e1GuiaSection', 'e1ActionPanel', 'e1ChecklistSection', 'e1DocsSection'],
            seg: ['seguimientoEtapas', 'e1StepsSection', 'e1Timeline', 'etapaMessages'],
            sub: ['e1ObsSection'],
            res: ['e1ResSection'],
        });
    }

    function renderExpedienteHeader(flow) {
        const root = document.getElementById('expedienteHeader');
        if (root && window.ExpedienteUI) {
            window.ExpedienteUI.renderHeader(root, flow, 'PROYECTO');
        }
    }

    function renderContinuidad() {
        const box = document.getElementById('e1Continuidad');
        if (!box) return;
        // Etapa 1 es la primera, siempre está disponible si hay tesis
        box.classList.remove('hidden');
    }

    function renderMeta(t) {
        const titleEl = document.getElementById('e1MetaTitle') || document.getElementById('e1Title');
        const codeEl = document.getElementById('e1MetaCode');
        const statusEl = document.getElementById('e1MetaStatus');
        const advisorEl = document.getElementById('e1MetaAdvisor');
        const membersEl = document.getElementById('e1Members');
        const subEl = document.getElementById('e1Subtitle');

        if (titleEl) titleEl.textContent = t.title || 'Proyecto de Tesis';
        if (codeEl) codeEl.textContent = t.expediente_code || '—';
        if (statusEl) {
            statusEl.textContent = estadoLabel(t.status);
            statusEl.className = `badge ${statusBadgeClass(t.status)} shrink-0`;
        }
        if (advisorEl) advisorEl.textContent = t.advisor_name || 'Pendiente de designación';
        if (subEl) {
            subEl.innerHTML = `Expediente <strong>${esc(t.expediente_code || '—')}</strong> · ${esc(t.title || '')}`;
        }

        if (membersEl) {
            const members = Array.isArray(t.members) ? t.members : [];
            if (!members.length) {
                membersEl.innerHTML = '<p class="text-xs text-slate-400 text-center py-3">Sin tesistas registrados.</p>';
                return;
            }
            membersEl.innerHTML = members.map(m => `
            <div class="list-item">
                <span class="badge ${m.position === 1 ? 'badge-primary' : 'badge-neutral'} shrink-0">Tesista ${m.position}</span>
                <div class="min-w-0">
                    <p class="text-sm font-medium text-slate-900 truncate">${esc(m.name || m.student_code || '—')}</p>
                    <p class="text-xs text-slate-500 truncate">${esc(m.student_code || '')} · ${esc(m.school || '')}</p>
                </div>
            </div>`).join('');
        }
    }

    function renderProgress(pct, currentStage) {
        const bar = document.getElementById('e1ProgressBar');
        const txt = document.getElementById('e1ProgressPct');
        const badge = document.getElementById('e1StatusBadge');
        const progText = document.getElementById('e1ProgressText');
        if (bar) bar.style.width = pct + '%';
        if (txt) txt.textContent = pct + '%';
        if (badge) {
            const name = currentStage ? currentStage.name : 'Completado';
            badge.innerHTML = `<span class="status-dot"></span> ${esc(name)}`;
            badge.className = 'badge badge-primary shrink-0';
        }
        if (progText) { progText.classList.remove('hidden'); progText.textContent = pct + '%'; }
    }

    /** Etiquetas de estado en lenguaje del tesista. */
    function estadoLabel(status) {
        return {
            REGISTRADO: 'En trámite', EN_REVISION: 'En dictamen del jurado',
            OBSERVADO: 'En subsanación', APROBADO: 'Aprobado',
            RECHAZADO: 'Rechazado', SUSTENTADO: 'Sustentado'
        }[String(status || '').toUpperCase()] || String(status || 'En trámite').replace(/_/g, ' ');
    }

    function statusBadgeClass(status) {
        const s = String(status || '').toUpperCase();
        return {
            'EN_REVISION': 'badge-primary', APROBADO: 'badge-success',
            'OBSERVADO': 'badge-warning', RECHAZADO: 'badge-danger',
            'REGISTRADO': 'badge-neutral'
        }[s] || 'badge-neutral';
    }

    function renderSteps() {
        const container = document.getElementById('e1StepsList');
        const counter = document.getElementById('e1StepCounter');
        const bar = document.getElementById('e1StepsBar');

        if (!container) return;

        const stepStates = computeStepStates();

        let doneCount = 0;
        container.innerHTML = STEPS.map((step, i) => {
            const state = stepStates[step.n] || 'pendiente';
            if (state === 'completado') doneCount++;
            const icon = state === 'completado' ? 'check-circle-2'
                : state === 'actual' ? 'clock' : 'circle';
            const cls = state === 'completado' ? 'text-emerald-600'
                : state === 'actual' ? 'text-[#14532d]' : 'text-slate-400';
            const pct = Math.round((doneCount / STEPS.length) * 100);
            if (bar) bar.style.width = pct + '%';
            if (counter) counter.textContent = `Paso ${step.n} de ${STEPS.length} · ${doneCount} completado${doneCount !== 1 ? 's' : ''}`;

            return `
            <div class="list-item border-b border-slate-100 last:border-0 py-3">
                <div class="flex items-start justify-between gap-3 min-w-0">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="shrink-0 mt-0.5"><i data-lucide="${icon}" class="w-4 h-4 ${cls}"></i></div>
                        <div class="min-w-0">
                            <p class="text-sm font-medium text-slate-800 truncate">${esc(step.title)}</p>
                            <span class="text-[10px] ${cls} font-medium">
                                ${state === 'completado' ? 'Completado'
                                : state === 'actual' ? 'En curso'
                                : 'Pendiente'}
                            </span>
                        </div>
                    </div>
                    <span class="badge ${state === 'completado' ? 'badge-success' : state === 'actual' ? 'badge-primary' : 'badge-neutral'} shrink-0">
                        ${esc(state)}
                    </span>
                </div>
            </div>`;
        }).join('');
        UI.refreshIcons();
    }

    function computeStepStates() {
        const states = {};
        const status = String((thesis && thesis.status) || '').toUpperCase();
        const docs = getThesisDocs();
        const obs = getObservations();
        const stageStatus = stage1 ? stage1.status : 'pendiente';
        const hasAdvisor = !!thesis.advisor_name;

        states[1] = 'completado';
        states[2] = thesisId ? 'completado' : 'actual';
        states[3] = (thesisId && thesis.modality === 'GRUPAL') ? 'completado' : 'completado';
        states[4] = thesisId ? 'completado' : 'pendiente';
        states[5] = hasAdvisor ? 'completado' : 'actual';
        states[6] = hasDoc('CARTA_APROBACION') ? 'completado' : 'pendiente';
        states[7] = (hasAdvisor || thesisId) ? 'completado' : 'pendiente';
        states[8] = thesisId ? 'completado' : 'pendiente';
        states[9] = hasAdvisor ? 'completado' : 'pendiente';
        states[10] = hasDoc('REPORTE_SIMILITUD') ? 'completado' : 'pendiente';
        states[11] = hasDoc('PROYECTO') ? 'completado' : 'pendiente';
        states[12] = (stageStatus === 'en_revision' || stageStatus === 'completado' || stageStatus === 'observado') ? 'completado' : 'pendiente';
        states[13] = thesisId ? 'completado' : 'pendiente';
        states[14] = (stageStatus === 'observado' || obs.length > 0) ? 'actual' : 'pendiente';
        states[15] = (stageStatus === 'completado') ? 'completado' : 'pendiente';

        return states;
    }

    async function renderActionPanel() {
        const container = document.getElementById('e1ActionPanel');
        if (!container) return;

        const states = computeStepStates();
        const accionables = s => s.type === 'upload' || s.type === 'action';
        const currentStep = STEPS.find(s => states[s.n] === 'actual' && accionables(s))
            || STEPS.find(s => states[s.n] === 'pendiente' && accionables(s))
            || STEPS.find(s => states[s.n] === 'actual')
            || STEPS.find(s => states[s.n] === 'pendiente')
            || STEPS[0];

        let html = '';

        switch (currentStep.n) {
            case 2: html = renderStep2Form(); break;
            case 3: html = renderStep3Form(); break;
            case 4: html = renderStep4Form(); break;
            case 5: html = await renderStep5Form(); break;
            case 6: html = renderStep6Upload(); break;
            case 7: html = renderStep7Action(); break;
            case 8: html = renderStep8Query(); break;
            case 9: html = renderStep9Info(); break;
            case 10: html = renderStep10Upload(); break;
            case 11: html = renderStep11Upload(); break;
            case 12: html = renderStep12Action(); break;
            case 13: html = renderStep13Query(); break;
            case 14: html = renderStep14Upload(); break;
            case 15: html = renderStep15Query(); break;
            default: html = `<p class="text-slate-500 text-center py-4">No hay acción pendiente.</p>`;
        }

        const stageStatusNow = stage1 ? stage1.status : 'pendiente';
        // Cuando la etapa está en subsanación (observado), el formulario de
        // corrección vive en la vista dividida Observaciones ↔ Subsanación.
        const plazoUsar = (stageStatusNow === 'observado' && stage1 && stage1.deadline_subsanacion)
            ? stage1.deadline_subsanacion : (stage1 && stage1.deadline);
        const plazoHtml = window.StageDocuments
            ? window.StageDocuments.deadlineHtml(plazoUsar) : '';
        const docsHtml = (stageStatusNow !== 'observado') && window.StageDocuments
            ? window.StageDocuments.uploadFieldsHtml('PROYECTO', (thesis && thesis.documents) || [], {
                observado: stageStatusNow === 'observado',
                stageStatus: stageStatusNow
            }) : '';
        container.innerHTML = plazoHtml + html + docsHtml;
        UI.refreshIcons();
        attachActionListeners(currentStep.n);
    }

    function renderStep2Form() {
        const session = UI.session() || {};
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Sus datos se toman de la sesión activa. Verifique que sean correctos.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Nombres y apellidos</p>
                    <p class="text-sm text-slate-800" id="e1s2Name">${esc(session.name || 'Cargando…')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código universitario</p>
                    <p class="text-sm text-slate-800" id="e1s2Code">${esc(session.student_code || 'Cargando…')}</p>
                </div>
                <div class="col-span-full">
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Correo institucional</p>
                    <p class="text-sm text-slate-800" id="e1s2Email">${esc(session.email || '—')}</p>
                </div>
            </div>
        </div>`;
    }

    function renderStep3Form() {
        const isGroup = thesis && thesis.modality === 'GRUPAL';
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Indique si el proyecto es individual o grupal (dos tesistas).</p>
            <div class="grid sm:grid-cols-2 gap-3 mb-4">
                <label class="flex items-start gap-3 p-3 rounded-xl border border-slate-300 cursor-pointer hover:bg-[#f0fdf4] has-[:checked]:border-[#15803d] has-[:checked]:bg-[#f0fdf4]">
                    <input type="radio" name="e1Modality" value="INDIVIDUAL" class="mt-1" ${!isGroup ? 'checked' : ''}>
                    <span class="min-w-0">
                        <span class="block text-sm font-semibold text-slate-900">Individual</span>
                        <span class="block text-xs text-slate-500">Un solo tesista</span>
                    </span>
                </label>
                <label class="flex items-start gap-3 p-3 rounded-xl border border-slate-300 cursor-pointer hover:bg-[#f0fdf4] has-[:checked]:border-[#15803d] has-[:checked]:bg-[#f0fdf4]">
                    <input type="radio" name="e1Modality" value="GRUPAL" class="mt-1" ${isGroup ? 'checked' : ''}>
                    <span class="min-w-0">
                        <span class="block text-sm font-semibold text-slate-900">Grupal</span>
                        <span class="block text-xs text-slate-500">Dos tesistas</span>
                    </span>
                </label>
            </div>
            <div id="e1s3Coauthor" class="${isGroup ? '' : 'hidden'} rounded-xl border border-[#bbf7d0] bg-[#f0fdf4]/40 p-4 stack">
                <p class="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-3">
                    <i data-lucide="user-plus" class="w-4 h-4 text-[#14532d]"></i>
                    Datos del segundo tesista
                </p>
                <div class="form-grid">
                    <div class="field">
                        <label for="e1s3CoauthorCode" class="label">Código universitario del segundo tesista *</label>
                        <input type="text" id="e1s3CoauthorCode" class="input" placeholder="Código registrado" autocomplete="off">
                    </div>
                    <div class="field">
                        <label for="e1s3CoauthorName" class="label">Nombre del segundo tesista</label>
                        <input type="text" id="e1s3CoauthorName" class="input bg-slate-100 text-slate-500" readonly placeholder="Se completa automáticamente">
                    </div>
                </div>
            </div>
            <div class="mt-3">
                <button type="button" class="btn btn-primary w-auto" id="e1s3SaveBtn">
                    <i data-lucide="save" class="w-4 h-4"></i><span>Guardar modalidad</span>
                </button>
            </div>
        </div>`;
    }

    function renderStep4Form() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Ingrese el título propuesto de su investigación de tesis.</p>
            <div class="field">
                <label for="e1s4Title" class="label">Título propuesto *</label>
                <input type="text" id="e1s4Title" class="input" value="${esc(thesis ? thesis.title : '')}" placeholder="Ej: Incidencia del estrés académico en estudiantes de psicología">
            </div>
            <div class="mt-3">
                <button type="button" class="btn btn-primary w-auto" id="e1s4SaveBtn">
                    <i data-lucide="save" class="w-4 h-4"></i><span>Guardar título</span>
                </button>
            </div>
        </div>`;
    }

    async function renderStep5Form() {
        let teachers = [];
        try {
            const data = await api.get('/teachers-matrix');
            if (!data.error && Array.isArray(data)) teachers = data.filter(t => t.availability_status === 'DISPONIBLE');
        } catch (e) { /* silencioso */ }

        const currentAdvisor = thesis ? thesis.advisor_name : '';
        const optionsHtml = teachers.map(t => `
            <option value="${t.teacher_id}">${esc(t.name)} (${esc(t.teacher_code)}) - ${esc(t.research_line)}
        `).join('');

        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Seleccione el docente asesor propuesto para su proyecto.</p>
            <div class="field">
                <label for="e1s5Advisor" class="label">Docente asesor *</label>
                <select id="e1s5Advisor" class="select">
                    <option value="">-- Seleccionar docente --</option>
                    ${optionsHtml}
                </select>
            </div>
            <p class="text-[10px] text-slate-400 mt-2">Solo se muestran docentes con disponibilidad de asesoramiento.</p>
            <div class="mt-3">
                <button type="button" class="btn btn-primary w-auto" id="e1s5SaveBtn">
                    <i data-lucide="save" class="w-4 h-4"></i><span>Designar asesor</span>
                </button>
            </div>
            ${currentAdvisor ? `<p class="text-[10px] text-emerald-600 mt-3">Asesor actual: <strong>${esc(currentAdvisor)}</strong></p>` : ''}
        </div>`;
    }

    function renderStep6Upload() {
        const doc = findDoc('CARTA_APROBACION');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte la carta de aceptación firmada por el docente asesor.</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-check-2" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Carta de aceptación del asesor</p>
                    <p class="dropzone-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="CARTA_APROBACION">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep7Action() {
        const hasAdvisor = thesis && thesis.advisor_name;
        return `
        <div class="bg-[#f0fdf4] rounded-xl p-5 border border-[#bbf7d0]">
            <p class="text-sm text-[#166534] mb-4">
                Una vez tenga el asesor designado y la carta de aceptación adjunta,
                genere la solicitud formal de designación de asesor.
            </p>
            ${hasAdvisor ? `
            <button type="button" class="btn btn-primary w-full" id="e1s7SendBtn">
                <i data-lucide="send" class="w-4 h-4"></i><span>Enviar solicitud de designación de asesor</span>
            </button>
            <p class="text-[10px] text-[#14532d] mt-3 text-center">
                La solicitud será derivada a Secretaría para su trámite ante el Decanato.
            </p>` : `
            <span class="badge badge-neutral">Primero debe designar un asesor (Paso 5)</span>
            `}
        </div>`;
    }

    function renderStep8Query() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Estado actual de su expediente en el trámite de designación de asesor.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado del expediente</p>
                    <p class="text-sm font-semibold text-slate-800" id="e1s8Status">${esc((thesis && thesis.status) ? thesis.status.replace(/_/g, ' ') : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Asesor designado</p>
                    <p class="text-sm font-semibold text-slate-800" id="e1s8Advisor">${esc(thesis ? thesis.advisor_name : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha de registro</p>
                    <p class="text-sm font-semibold text-slate-800" id="e1s8Date">${esc(thesis ? thesis.submission_date : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código expediente</p>
                    <p class="text-sm font-semibold text-slate-800" id="e1s8Code">${esc(thesis ? thesis.expediente_code : '—')}</p>
                </div>
            </div>
            <button type="button" class="btn btn-outline w-auto mt-4" id="e1s8RefreshBtn">
                <i data-lucide="refresh-cw" class="w-4 h-4"></i><span>Actualizar consulta</span>
            </button>
        </div>`;
    }

    function renderStep9Info() {
        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">
                El asesor ha sido designado. Ya puede preparar el proyecto de tesis
                bajo su asesoría antes de presentar el informe de conformidad y el
                documento digital.
            </p>
            <ul class="list-disc list-inside text-sm text-slate-600 space-y-2">
                <li>Desarrolle la propuesta de investigación con su asesor.</li>
                <li>Obtenga el informe de conformidad firmado por el asesor.</li>
                <li>Prepare el proyecto de tesis en formato digital (PDF o Word).</li>
            </ul>
        </div>`;
    }

    function renderStep10Upload() {
        const doc = findDoc('REPORTE_SIMILITUD');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte el reporte de similitud del proyecto (antiplagio).</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-check-2" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Reporte de similitud</p>
                    <p class="dropzone-hint">PDF · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,application/pdf" data-file-input data-doc-type="REPORTE_SIMILITUD">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep11Upload() {
        const doc = findDoc('PROYECTO');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte el proyecto de tesis en formato digital.</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-text" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Proyecto de tesis digital</p>
                    <p class="dropzone-hint">PDF o Word · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="PROYECTO">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep12Action() {
        const docsList = [
            ['PROYECTO', 'Proyecto de Tesis adjunto'],
            ['CARTA_APROBACION', 'Carta del asesor adjunta'],
            ['REPORTE_SIMILITUD', 'Reporte de similitud adjunto'],
            ['BOLETA_PAGO', 'Comprobante de pago adjunto'],
        ];
        const faltan = docsList.filter(([type]) => !findDoc(type));
        const listo = faltan.length === 0;
        const stageStatus = stage1 ? stage1.status : 'pendiente';
        const canSubmit = stageStatus === 'en_proceso' || stageStatus === 'observado';

        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Envía el proyecto para revisión y designación del jurado.</p>
            <div class="space-y-3">
                ${docsList.map(([type, label]) => `
                <div class="flex items-center gap-2">
                    <span class="badge ${findDoc(type) ? 'badge-success' : 'badge-neutral'} text-[10px]">${findDoc(type) ? '✓' : '○'}</span>
                    <span class="text-xs text-slate-600">${label}</span>
                </div>`).join('')}
            </div>
            ${!listo
                ? `<p class="text-[10px] text-amber-700 mt-3">Debe adjuntar los documentos pendientes antes de enviar.</p>`
                : canSubmit
                    ? `<button type="button" class="btn btn-primary w-full" id="e1s12SendBtn">
                        <i data-lucide="send" class="w-4 h-4"></i><span>Enviar solicitud de revisión y designación del jurado</span>
                      </button>`
                    : `<span class="badge badge-primary">Etapa en revisión por el jurado</span>`}
        </div>`;
    }

    function renderStep13Query() {
        const juries = Array.isArray(thesis && thesis.juries) ? thesis.juries : [];
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Estado de evaluación del proyecto por el jurado.</p>
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Jurados asignados</span>
                    <span class="text-xs font-semibold text-slate-800">${juries.length || 0}</span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Estado del expediente</span>
                    <span class="badge ${statusBadgeClass(thesis ? thesis.status : 'REGISTRADO')} text-[10px]">
                        ${esc((thesis && thesis.status) ? thesis.status.replace(/_/g, ' ') : '—')}
                    </span>
                </div>
            </div>
            ${juries.length ? `
            <div class="mt-3 space-y-2">
                ${thesis.juries.map(j => `
                <div class="list-item border-b border-slate-100 last:border-0 pb-2">
                    <div class="flex items-center justify-between gap-3 min-w-0">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="avatar avatar-slate">${UI.initials(j.teacher_name || 'Docente')}</div>
                            <div class="min-w-0">
                                <p class="text-xs font-bold text-slate-800 truncate">${esc(j.teacher_name || 'Docente')}</p>
                                <span class="text-[10px] text-slate-400">${esc(j.role || 'Jurado')}</span>
                            </div>
                        </div>
                        <span class="badge ${String(j.evaluation_status || 'PENDIENTE').toUpperCase() === 'APROBADO' ? 'badge-success' : 'badge-neutral'} text-[10px] shrink-0">
                            ${esc(j.evaluation_status || 'Pendiente')}
                        </span>
                    </div>
                </div>`).join('')}
            </div>` : `<p class="text-[10px] text-slate-400 mt-3 text-center">Aún no se han asignado jurados.</p>`}
        </div>`;
    }

    function renderStep14Upload() {
        const obs = getObservations();
        const doc = findDoc('PROYECTO_CORREGIDO');
        const stageStatus = stage1 ? stage1.status : 'pendiente';

        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">
                Si el jurado emitió observaciones, descarge el informe, realice las
                correcciones y vuelva a presentar el proyecto corregido.
            </p>
            ${obs.length ? `
            <div class="mb-4">
                <p class="text-[10px] uppercase font-bold text-amber-700 mb-2">Observaciones recibidas</p>
                <ul class="stack-sm text-xs text-slate-700">
                    ${obs.map(o => `<li class="list-item bg-amber-50/50 p-2 rounded">
                        <p class="text-xs font-semibold text-amber-800">${esc(o.category)}</p>
                        <p class="text-xs text-amber-700">${esc(o.content)}</p>
                        <p class="text-[10px] text-amber-500 mt-1">${esc(o.created_at || '')}</li>`).join('')}
                </ul>
            </div>` : `<p class="text-[10px] text-slate-400 mb-3">No hay observaciones activas en este momento.</p>`}
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="refresh-cw" class="w-5 h-5 text-amber-600"></i></div>
                    <p class="dropzone-title">Proyecto corregido</p>
                    <p class="dropzone-hint">PDF o DOCX · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="PROYECTO_CORREGIDO">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
            ${stageStatus === 'observado' ? `
            <button type="button" class="btn btn-primary w-full mt-4" id="e1s14ResubmitBtn">
                <i data-lucide="send" class="w-4 h-4"></i><span>Re-enviar proyecto corregido a revisión</span>
            </button>` : ''}
        </div>`;
    }

    function renderStep15Query() {
        return `
        <div class="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
            <p class="text-sm text-emerald-800 mb-4">Estado de la resolución de aprobación del proyecto.</p>
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Estado de la etapa</span>
                    <span class="badge ${stage1 && stage1.status === 'completado' ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${esc(stage1 ? stage1.status : 'Pendiente')}
                    </span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Visto bueno de Secretaría</span>
                    <span class="badge ${stage1 && stage1.status === 'completado' ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${stage1 && stage1.status === 'completado' ? 'Registrado' : 'Pendiente'}
                    </span>
                </div>
            </div>
            ${stage1 && stage1.status === 'completado' ? `
            <button type="button" class="btn btn-outline w-auto mt-4" id="e1s15LoadResBtn">
                <i data-lucide="file-check" class="w-4 h-4"></i><span>Cargar datos de la resolución</span>
            </button>` : `<p class="text-[10px] text-emerald-700 mt-3 text-center">La resolución se registrará cuando Secretaría apruebe el proyecto.</p>`}
        </div>`;
    }

    function getThesisDocs() {
        return Array.isArray(thesis ? thesis.documents : []) ? thesis.documents : [];
    }

    function findDoc(key) {
        const docs = getThesisDocs();
        const k = String(key).toUpperCase();
        return docs.find(d => (d.type || '').toUpperCase() === k)
            || docs.find(d => (d.name || '').toUpperCase().includes(k));
    }

    function hasDoc(key) {
        return !!findDoc(key);
    }

    function renderDocPreview(doc) {
        return `
        <div class="mt-3 list-item">
            <div class="flex items-center justify-between gap-3 min-w-0">
                <div class="flex items-center gap-3 min-w-0">
                    <i data-lucide="file-text" class="w-4 h-4 shrink-0 text-[#14532d]"></i>
                    <div class="min-w-0">
                        <p class="truncate text-xs font-semibold text-slate-700" title="${esc(doc.name)}">${esc(doc.name)}</p>
                        <span class="text-[10px] text-slate-40">${esc(doc.type || 'PDF')} · ${esc(doc.uploaded_at || '')}</span>
                    </div>
                </div>
                <a href="../proxy.php?path=/api/documents/file/${doc.id}&download=1" class="btn btn-outline btn-sm" download>
                    <i data-lucide="download" class="w-3 h-3"></i><span>Descargar</span>
                </a>
            </div>
        </div>`;
    }


    function renderChecklist() {
        if (window.StageChecklist) {
            window.StageChecklist.render('e1ChecklistList', 'e1ChecklistCount', stage1);
        }
    }

    function renderDocuments() {
        const section = document.getElementById('e1DocsSection');
        const list = document.getElementById('e1DocsList');
        if (!section || !list) return;

        const docs = getThesisDocs();
        if (docs.length) {
            section.classList.remove('hidden');
            list.innerHTML = docs.map(d => `
            <li class="list-item">
                <div class="flex items-center justify-between gap-3 min-w-0">
                    <div class="flex items-center gap-3 min-w-0">
                        <i data-lucide="file-text" class="w-4 h-4 shrink-0 text-[#14532d]"></i>
                        <div class="min-w-0">
                            <p class="truncate text-xs font-semibold text-slate-700" title="${esc(d.name)}">${esc(d.name)}</p>
                            <span class="text-[10px] text-slate-400">${esc(d.type || 'PDF')} · ${esc(d.uploaded_at || '')}</span>
                        </div>
                    </div>
                    <a href="../proxy.php?path=/api/documents/file/${d.id}&download=1" class="btn btn-outline btn-sm" download>
                        <i data-lucide="download" class="w-3 h-3"></i><span>Descargar</span>
                    </a>
                </div>
            </li>`).join('');
        } else {
            section.classList.add('hidden');
        }
        UI.refreshIcons();
    }

    function getObservations() {
        return Array.isArray(stage1 ? stage1.observations : []) ? stage1.observations : [];
    }

    function renderObservations() {
        const section = document.getElementById('e1ObsSection');
        const list = document.getElementById('e1ObsList');
        const panel = document.getElementById('e1SubsanacionPanel');
        if (!section || !list) return;

        const obs = getObservations();
        const stageStatus = stage1 ? stage1.status : 'pendiente';
        // La vista se muestra con feedback y, si la etapa fue observada, con el
        // panel de subsanación (contador + formulario de corrección).
        const show = obs.length > 0 || stageStatus === 'observado';
        if (section) section.classList.toggle('hidden', !show);
        if (list) list.innerHTML = window.ExpedienteUI
            ? window.ExpedienteUI.subsanacionFeedbackHtml(stage1, obs)
            : '';
        if (panel) panel.innerHTML = stageStatus === 'observado' && window.ExpedienteUI
            ? window.ExpedienteUI.subsanacionPanelHtml(stage1, { thesis }, 'e1')
            : '';
        UI.refreshIcons();
    }

    function renderTimeline(events) {
        const container = document.getElementById('e1Timeline');
        if (!container) return;
        const evts = Array.isArray(events) ? events : [];
        let itemsHtml = '';
        if (evts.length) {
            itemsHtml = evts.map(e => `
            <li class="flex gap-3">
                <span class="shrink-0 mt-1"><span class="flex w-4 h-4 rounded-full bg-[#15803d] items-center justify-center"><span class="w-1.5 h-1.5 rounded-full bg-white"></span></span></span>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="text-xs font-bold text-slate-800">${esc(e.description)}</p>
                        <span class="text-[11px] text-slate-400">${esc(e.created_at || '')}</span>
                    </div>
                    ${e.actor_role ? `<p class="text-[10px] text-slate-500 mt-0.5">${esc(e.actor_role)} · ${esc(e.event_type || '')}</p>` : ''}
                </div>
            </li>`).join('');
        } else {
            itemsHtml = `<li class="text-xs text-slate-400 text-center py-4">Sin movimientos registrados.</li>`;
        }
        container.innerHTML = `<ul class="stack">${itemsHtml}</ul>`;
        UI.refreshIcons();
    }

    function renderResolution() {
        const section = document.getElementById('e1ResSection');
        if (!section) return;
        if (stage1 && stage1.status === 'completado') {
            section.classList.remove('hidden');
        } else {
            section.classList.add('hidden');
        }
    }

    function attachActionListeners(stepN) {
        const btn3 = document.getElementById('e1s3SaveBtn');
        if (btn3) {
            btn3.onclick = async () => {
                const modality = document.querySelector('input[name="e1Modality"]:checked')?.value || 'INDIVIDUAL';
                const coauthorCode = document.getElementById('e1s3CoauthorCode')?.value.trim() || '';
                if (modality === 'GRUPAL' && !coauthorCode) { UI.notify('Ingrese el código del segundo tesista', 'error'); return; }
                UI.notify('Guardando modalidad…', 'info');
                await reload();
            };
        }

        const btn4 = document.getElementById('e1s4SaveBtn');
        if (btn4) {
            btn4.onclick = async () => {
                const title = document.getElementById('e1s4Title')?.value.trim();
                if (!title) { UI.notify('Ingrese el título', 'error'); return; }
                try {
                    await api.put(`/theses/${thesisId}`, { title });
                    UI.notify('Título actualizado', 'success');
                    await reload();
                } catch (e) { UI.notify(e.message || 'Error', 'error'); }
            };
        }

        const btn5 = document.getElementById('e1s5SaveBtn');
        if (btn5) {
            btn5.onclick = async () => {
                const advisorId = document.getElementById('e1s5Advisor')?.value;
                if (!advisorId) { UI.notify('Seleccione un docente asesor', 'error'); return; }
                try {
                    await api.put(`/theses/${thesisId}`, { advisor_teacher_id: parseInt(advisorId) });
                    UI.notify('Asesor designado', 'success');
                    await reload();
                } catch (e) { UI.notify(e.message || 'Error', 'error'); }
            };
        }

        document.querySelectorAll('[data-file-input]').forEach(input => {
            input.onchange = async () => {
                if (!input.files[0]) return;
                const docType = input.dataset.docType || 'PDF_TESIS';
                const validacion = window.StageDocuments
                    ? window.StageDocuments.validateFile('PROYECTO', docType, input.files[0]) : null;
                if (validacion && !validacion.ok) {
                    UI.notify(validacion.error, 'error');
                    input.value = '';
                    return;
                }
                const fd = new FormData();
                fd.append('file', input.files[0]);
                fd.append('thesis_id', thesisId);
                fd.append('name', input.files[0].name);
                fd.append('type', docType);
                const btn = input.closest('.doc-card-upload') || input.closest('.dropzone');
                UI.setLoading(btn, true, 'Subiendo…');
                try {
                    const data = await (stage1 && window.services?.documents?.uploadToStage
                        ? window.services.documents.uploadToStage(thesisId, stage1.id, input.files[0], { name: input.files[0].name, type: docType })
                        : window.services?.documents?.upload(thesisId, input.files[0], { name: input.files[0].name, type: docType }) || api.post('/documents/upload', fd));
                    if (data && data.error) { UI.notify(data.error || 'Error al subir', 'error'); }
                    else { UI.notify('Documento subido', 'success'); input.value = ''; await reload(); }
                } finally { UI.setLoading(btn, false); }
            };
        });

        const btn7 = document.getElementById('e1s7SendBtn');
        if (btn7) {
            btn7.onclick = async () => {
                UI.notify('Enviando solicitud de designación de asesor…', 'info');
                await reload();
            };
        }

        const btn8 = document.getElementById('e1s8RefreshBtn');
        if (btn8) btn8.onclick = reload;

        const btn12 = document.getElementById('e1s12SendBtn');
        if (btn12) {
            btn12.onclick = async () => {
                if (!stage1) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'PROYECTO', (thesis && thesis.documents) || [],
                    { observado: stage1.status === 'observado' });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btn12, true, 'Enviando a revisión…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage1.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Enviado a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btn12, false); }
            };
        }

        const btn14 = document.getElementById('e1s14ResubmitBtn');
        if (btn14) {
            btn14.onclick = async () => {
                if (!stage1) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'PROYECTO', (thesis && thesis.documents) || [], { observado: true });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btn14, true, 'Re-enviando a revisión…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage1.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Re-enviado a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btn14, false); }
            };
        }

        const btn15 = document.getElementById('e1s15LoadResBtn');
        if (btn15) {
            btn15.onclick = async () => {
                try {
                    const res = await api.get(`/theses/${thesisId}/resolution`);
                    if (!res.error) {
                        document.getElementById('e1ResNumber').textContent = res.resolution_number || '—';
                        document.getElementById('e1ResDate').textContent = res.date || '—';
                    }
                } catch (e) { /* silencioso */ }
            };
        }

        // Botón de la vista de subsanación (panel derecho de Observaciones).
        const btnSub = document.getElementById('e1SubsanacionSubmitBtn');
        if (btnSub) {
            btnSub.onclick = async () => {
                if (!stage1) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'PROYECTO', (thesis && thesis.documents) || [], { observado: true });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btnSub, true, 'Enviando corrección…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage1.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Corrección enviada a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btnSub, false); }
            };
        }

        const goBtn = document.getElementById('e1GoStage2');
        if (goBtn) {
            goBtn.onclick = () => { window.location.href = 'etapa2-borrador.php'; };
        }
    }

    function showNoThesis(msg) {
        const root = document.querySelector('.max-w-7xl');
        if (!root) return;
        root.innerHTML = `
        <section class="card card-pad text-center py-12">
            <div class="empty-icon" style="margin:0 auto 1rem"><i data-lucide="file-plus-2" width="48" height="48"></i></div>
            <h2 class="text-lg font-bold text-slate-900">Aún no tiene un expediente de tesis</h2>
            <p class="text-slate-600 mt-2">${esc(msg || 'Regístrese en Mesa de Partes para iniciar el trámite.')}</p>
            <a href="expediente.php" class="btn btn-primary mt-4 inline-block">
                <i data-lucide="file-plus-2" class="w-4 h-4"></i><span>Ir a Mesa de Partes</span>
            </a>
        </section>`;
        UI.refreshIcons();
    }

    function esc(v) { return UI.escapeHTML(v ?? ''); }

    return { init, reload };
})();