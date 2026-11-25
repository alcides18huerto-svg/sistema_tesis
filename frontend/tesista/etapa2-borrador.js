/**
 * etapa2-borrador.js — Etapa 2: Borrador de Tesis (Módulo Tesista).
 * Procedimiento de presentación del borrador, conformidad del asesor,
 * revisión del jurado, observaciones y dictamen de suficiencia.
 * Conecta con la API Flask (PostgreSQL) a través de proxy.php.
 */
'use strict';

const Etapa2Borrador = (() => {
    let thesisId = null;
    let role = 'TESISTA';
    let thesis = null;
    let stage2 = null;
    let flow = null; // Almacenar flujo para uso en renderContinuidad

    const STEPS = [
        { n: 1,  title: 'Ingresar a su expediente aprobado',                 type: 'info',  done: false },
        { n: 2,  title: 'Consultar la fecha de aprobación del proyecto',     type: 'query', done: false },
        { n: 3,  title: 'Desarrollar la investigación con el asesor',        type: 'info',  done: false },
        { n: 4,  title: 'Preparar el borrador de tesis',                     type: 'info',  done: false },
        { n: 5,  title: 'Solicitar la conformidad del asesor',               type: 'action',done: false },
        { n: 6,  title: 'Adjuntar el informe de conformidad',                type: 'upload',done: false },
        { n: 7,  title: 'Adjuntar el borrador de tesis digital',             type: 'upload',done: false },
        { n: 8,  title: 'Adjuntar la solicitud de revisión del borrador',    type: 'upload',done: false },
        { n: 9,  title: 'Enviar el expediente para revisión',                type: 'action',done: false },
        { n: 10, title: 'Consultar el estado de evaluación',                 type: 'query', done: false },
        { n: 11, title: 'Si existen observaciones, descargar el informe',    type: 'query', done: false },
        { n: 12, title: 'Realizar las correcciones',                         type: 'info',  done: false },
        { n: 13, title: 'Adjuntar el borrador corregido',                    type: 'upload',done: false },
        { n: 14, title: 'Enviar nuevamente la solicitud de revisión',        type: 'action',done: false },
        { n: 15, title: 'Consultar el dictamen final de suficiencia',        type: 'query', done: false },
    ];

    const REQUIRED_DOCS = [
        { key: 'RESOLUCION_APROBACION', label: 'Resolución de aprobación del proyecto', step: 2 },
        { key: 'SOLICITUD_REVISION',    label: 'Solicitud de revisión del borrador',    step: 8 },
        { key: 'CONFORMIDAD_ASESOR',    label: 'Informe de conformidad del asesor',     step: 6 },
        { key: 'BORRADOR',              label: 'Borrador de tesis en formato digital',  step: 7 },
        { key: 'BORRADOR_CORREGIDO',    label: 'Borrador corregido (tras observaciones)', step: 13 },
    ];

    async function init() {
        const session = UI.session();
        role = (session && session.role) ? session.role : 'TESISTA';

        flow = await api.get('/stages/my/flow');
        if (flow.error) {
            showNoThesis(flow.error);
            return;
        }

        thesisId = flow.thesis.id;
        thesis = flow.thesis;
        stage2 = flow.stages.find(s => s.order === 2) || flow.stages[1];

        // Cabecera global: stepper de 3 etapas + estado + semáforo de 15 días.
        renderExpedienteHeader(flow);

        // Restricción de continuidad: etapa 2 requiere etapa 1 completada
        renderContinuidad();

        renderMeta(thesis);
        renderProgress(flow.progress_percent, flow.current_stage);
        renderSteps();
        renderActionPanel();
        renderDocuments();
        renderChecklist();
        renderObservations();
        // El botón de subsanación se inyecta en renderObservations: enlazarlo
        // después de que exista en el DOM.
        attachActionListeners();
        renderTimeline(flow.events || []);
        renderDictamen();
        // Reafirmar el bloqueo después de que los renderers quitaron `hidden`.
        renderContinuidad();
        applyTabs();

        window.UI.refreshIcons();
    }

    async function reload() {
        flow = await api.get('/stages/my/flow');
        if (flow.error) return;
        thesisId = flow.thesis.id;
        thesis = flow.thesis;
        stage2 = flow.stages.find(s => s.order === 2) || flow.stages[1];
        renderExpedienteHeader(flow);
        renderContinuidad();
        renderMeta(thesis);
        renderProgress(flow.progress_percent, flow.current_stage);
        renderSteps();
        renderActionPanel();
        renderDocuments();
        renderChecklist();
        renderObservations();
        // El botón de subsanación se inyecta en renderObservations: enlazarlo
        // después de que exista en el DOM.
        attachActionListeners();
        renderTimeline(flow.events || []);
        renderDictamen();
        renderContinuidad();
        applyTabs();
    }

    /** Reordena los cards existentes en las 4 pestañas de la etapa. */
    function applyTabs() {
        if (!window.EtapaTabs) return;
        window.EtapaTabs.mount('e2Tabs', {
            docs: ['e2GuiaSection', 'e2ActionPanel', 'e2ChecklistSection', 'e2DocsSection'],
            seg: ['seguimientoEtapas', 'e2StepsSection', 'e2Timeline', 'etapaMessages'],
            sub: ['e2ObsSection'],
            res: ['e2DictamenSection'],
        });
    }

    function renderExpedienteHeader(flow) {
        const root = document.getElementById('expedienteHeader');
        if (root && window.ExpedienteUI) {
            window.ExpedienteUI.renderHeader(root, flow, 'BORRADOR');
        }
    }

    function renderContinuidad() {
        const box = document.getElementById('e2Continuidad');
        const msg = document.getElementById('e2ContinuidadMsg');
        if (!box) return;

        // Etapa 2 requiere que la Etapa 1 (Proyecto) esté completada
        const stage1 = flow.stages.find(s => s.order === 1);
        const stage1Completed = stage2 && stage2.order > 1
            ? (stage1 && stage1.status === 'completado')
            : false;

        // Si la etapa 1 no está completada, bloquear todo el contenido de la etapa 2
        if (!stage1Completed) {
            box.classList.remove('hidden');
            msg.textContent = 'Debe completar la Etapa 1 (Proyecto de Tesis) con visto bueno de Secretaría antes de acceder a esta etapa.';
            // Ocultar paneles de acción y documentos si está bloqueado
            document.getElementById('e2ActionPanel')?.classList.add('hidden');
            document.getElementById('e2DocsSection')?.classList.add('hidden');
            document.getElementById('e2ObsSection')?.classList.add('hidden');
            document.getElementById('e2DictamenSection')?.classList.add('hidden');
        } else {
            box.classList.add('hidden');
            document.getElementById('e2ActionPanel')?.classList.remove('hidden');
        }
    }

    function renderMeta(t) {
        const titleEl = document.getElementById('e2MetaTitle') || document.getElementById('e2Title');
        const codeEl = document.getElementById('e2MetaCode');
        const statusEl = document.getElementById('e2MetaStatus');
        const advisorEl = document.getElementById('e2MetaAdvisor');
        const membersEl = document.getElementById('e2Members');
        const subEl = document.getElementById('e2Subtitle');

        if (titleEl) titleEl.textContent = t.title || 'Borrador de Tesis';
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
        const bar = document.getElementById('e2ProgressBar');
        const txt = document.getElementById('e2ProgressPct');
        const badge = document.getElementById('e2StatusBadge');
        const progText = document.getElementById('e2ProgressText');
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
        const container = document.getElementById('e2StepsList');
        const counter = document.getElementById('e2StepCounter');
        const bar = document.getElementById('e2StepsBar');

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
        const stageStatus = stage2 ? stage2.status : 'pendiente';
        const hasProjectApproved = status === 'APROBADO' || stageStatus !== 'pendiente';

        states[1] = thesisId ? 'completado' : 'pendiente';
        states[2] = hasProjectApproved ? 'completado' : 'pendiente';
        states[3] = thesisId ? 'completado' : 'pendiente';
        states[4] = thesisId ? 'completado' : 'pendiente';
        states[5] = hasDoc('CONFORMIDAD_ASESOR') ? 'completado' : 'actual';
        states[6] = hasDoc('CONFORMIDAD_ASESOR') ? 'completado' : 'pendiente';
        states[7] = hasDoc('BORRADOR') ? 'completado' : 'pendiente';
        states[8] = hasDoc('SOLICITUD_REVISION') ? 'completado' : 'pendiente';
        states[9] = (stageStatus === 'en_revision' || stageStatus === 'completado' || stageStatus === 'observado') ? 'completado' : 'pendiente';
        states[10] = thesisId ? 'completado' : 'pendiente';
        states[11] = (obs.length > 0 || stageStatus === 'observado') ? 'completado' : 'pendiente';
        states[12] = (obs.length > 0 || stageStatus === 'observado') ? 'completado' : 'pendiente';
        states[13] = hasDoc('BORRADOR_CORREGIDO') ? 'completado' : 'pendiente';
        states[14] = (stageStatus === 'observado' || (obs.length > 0 && hasDoc('BORRADOR_CORREGIDO'))) ? 'completado' : 'pendiente';
        states[15] = (stageStatus === 'completado') ? 'completado' : 'pendiente';

        return states;
    }

    function renderActionPanel() {
        const container = document.getElementById('e2ActionPanel');
        if (!container) return;

        const states = computeStepStates();
        const currentStep = STEPS.find(s => states[s.n] === 'actual') || STEPS.find(s => states[s.n] === 'pendiente') || STEPS[0];

        let html = '';

        switch (currentStep.n) {
            case 1: html = renderStep1Info(); break;
            case 2: html = renderStep2Query(); break;
            case 3: html = renderStep3Info(); break;
            case 4: html = renderStep4Info(); break;
            case 5: html = renderStep5Action(); break;
            case 6: html = renderStep6Upload(); break;
            case 7: html = renderStep7Upload(); break;
            case 8: html = renderStep8Upload(); break;
            case 9: html = renderStep9Action(); break;
            case 10: html = renderStep10Query(); break;
            case 11: html = renderStep11Query(); break;
            case 12: html = renderStep12Info(); break;
            case 13: html = renderStep13Upload(); break;
            case 14: html = renderStep14Action(); break;
            case 15: html = renderStep15Query(); break;
            default: html = `<p class="text-slate-500 text-center py-4">No hay acción pendiente.</p>`;
        }

        const esObservado = Boolean(stage2 && stage2.status === 'observado');
        const plazoUsar = (esObservado && stage2 && stage2.deadline_subsanacion)
            ? stage2.deadline_subsanacion : (stage2 && stage2.deadline);
        const plazoHtml = window.StageDocuments
            ? window.StageDocuments.deadlineHtml(plazoUsar) : '';
        const docsHtml = (stage2 && stage2.status !== 'observado') && window.StageDocuments
            ? window.StageDocuments.uploadFieldsHtml('BORRADOR', (thesis && thesis.documents) || [], {
                observado: stage2 && stage2.status === 'observado',
                stageStatus: stage2 && stage2.status
            }) : '';
        container.innerHTML = plazoHtml + html + docsHtml;
        UI.refreshIcons();
        attachActionListeners(currentStep.n);
    }

    function renderStep1Info() {
        return `
        <div class="bg-[#f0fdf4] rounded-xl p-5 border border-[#bbf7d0]">
            <p class="text-sm text-[#166534] mb-4">
                Su expediente se encuentra en la Etapa 2. Puede continuar con la
                presentación del borrador de tesis.
            </p>
            <div class="space-y-2 text-sm text-slate-600">
                <p><i data-lucide="check-circle" class="w-4 h-4 text-emerald-500 mr-2"></i> Proyecto de tesis aprobado por el jurado.</p>
                <p><i data-lucide="check-circle" class="w-4 h-4 text-emerald-500 mr-2"></i> Resolución de aprobación registrada.</p>
                <p><i data-lucide="check-circle" class="w-4 h-4 text-emerald-500 mr-2"></i> Asesor designado para esta etapa.</p>
            </div>
        </div>`;
    }

    function renderStep2Query() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Fecha y estado de aprobación del proyecto de tesis.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado del proyecto</p>
                    <p class="text-sm font-semibold text-slate-800" id="e2s2Status">${esc((thesis && thesis.status) ? thesis.status.replace(/_/g, ' ') : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha de aprobación</p>
                    <p class="text-sm font-semibold text-slate-800" id="e2s2Date">${esc(thesis && thesis.resolution_date ? thesis.resolution_date : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">N.º Resolución</p>
                    <p class="text-sm font-semibold text-slate-800" id="e2s2ResNum">${esc(thesis ? thesis.resolution_number : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código expediente</p>
                    <p class="text-sm font-semibold text-slate-800" id="e2s2Code">${esc(thesis ? thesis.expediente_code : '—')}</p>
                </div>
            </div>
        </div>`;
    }

    function renderStep3Info() {
        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">
                Desarrolle su investigación junto con el docente asesor designado.
            </p>
            <ul class="list-disc list-inside text-sm text-slate-600 space-y-2">
                <li>Defina la metodología y los instrumentos de recolección de datos.</li>
                <li>Avance en los capítulos del borrador bajo la guía del asesor.</li>
                <li>Coordine reuniones de seguimiento con el docente asesor.</li>
            </ul>
        </div>`;
    }

    function renderStep4Info() {
        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">Prepare el borrador completo de la tesis.</p>
            <ul class="list-disc list-inside text-sm text-slate-600 space-y-2">
                <li>Introducción y problemática.</li>
                <li>Marco teórico y referencial.</li>
                <li>Metodología de investigación.</li>
                <li>Resultados y análisis.</li>
                <li>Conclusiones y referencias bibliográficas.</li>
            </ul>
        </div>`;
    }

    function renderStep5Action() {
        const hasAdvisor = thesis && thesis.advisor_name;
        return `
        <div class="bg-[#f0fdf4] rounded-xl p-5 border border-[#bbf7d0]">
            <p class="text-sm text-[#166534] mb-4">
                Solicite al docente asesor que revise y emita el informe de conformidad
                sobre el borrador de tesis.
            </p>
            ${hasAdvisor ? `
            <div class="space-y-3">
                <div class="flex items-center gap-3">
                    <div class="avatar avatar-slate">${UI.initials(thesis.advisor_name || 'Docente')}</div>
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-slate-800">${esc(thesis.advisor_name)}</p>
                        <span class="text-[10px] text-slate-500">Docente asesor asignado</span>
                    </div>
                </div>
                <p class="text-[10px] text-[#14532d]">
                    Una vez el asesor le entregue el informe firmado, adjúntelo en el Paso 6.
                </p>
            </div>` : `
            <span class="badge badge-neutral">Asesor aún no designado para esta etapa</span>
            `}
        </div>`;
    }

    function renderStep6Upload() {
        const doc = findDoc('CONFORMIDAD_ASESOR');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte el informe de conformidad del asesor (documento firmado por el docente asesor sobre el borrador).</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-check-2" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Informe de conformidad del asesor</p>
                    <p class="dropzone-hint">PDF, DOC o DOCX · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="CONFORMIDAD_ASESOR">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep7Upload() {
        const doc = findDoc('BORRADOR');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte el borrador de tesis en formato digital.</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-text" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Borrador de tesis digital</p>
                    <p class="dropzone-hint">PDF o Word · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="BORRADOR">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep8Upload() {
        const doc = findDoc('SOLICITUD_REVISION');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte la solicitud formal de revisión del borrador.</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-signature" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Solicitud de revisión del borrador</p>
                    <p class="dropzone-hint">PDF o Word · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="SOLICITUD_REVISION">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep9Action() {
        const hasConformity = !!findDoc('CONFORMIDAD_ASESOR');
        const hasBorrador = !!findDoc('BORRADOR');
        const hasSolicitud = !!findDoc('SOLICITUD_REVISION');
        const stageStatus = stage2 ? stage2.status : 'pendiente';
        const canSubmit = stageStatus === 'en_proceso' || stageStatus === 'observado';

        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Envía el expediente para revisión del jurado.</p>
            <div class="space-y-3">
                <div class="flex items-center gap-2">
                    <span class="badge ${hasConformity ? 'badge-success' : 'badge-neutral'} text-[10px]">${hasConformity ? '✓' : '○'}</span>
                    <span class="text-xs text-slate-600">Informe de conformidad del asesor adjunto</span>
                </div>
                <div class="flex items-center gap-2">
                    <span class="badge ${hasBorrador ? 'badge-success' : 'badge-neutral'} text-[10px]">${hasBorrador ? '✓' : '○'}</span>
                    <span class="text-xs text-slate-600">Borrador de tesis digital adjunto</span>
                </div>
                <div class="flex items-center gap-2">
                    <span class="badge ${hasSolicitud ? 'badge-success' : 'badge-neutral'} text-[10px]">${hasSolicitud ? '✓' : '○'}</span>
                    <span class="text-xs text-slate-600">Solicitud de revisión del borrador adjunta</span>
                </div>
            </div>
            ${!hasConformity || !hasBorrador || !hasSolicitud
                ? `<p class="text-[10px] text-amber-700 mt-3">Debe adjuntar los tres documentos antes de enviar.</p>`
                : canSubmit
                    ? `<button type="button" class="btn btn-primary w-full" id="e2s9SendBtn">
                        <i data-lucide="send" class="w-4 h-4"></i><span>Enviar expediente para revisión del jurado</span>
                      </button>`
                    : `<span class="badge badge-primary">Etapa en revisión por el jurado</span>`}
        </div>`;
    }

    function renderStep10Query() {
        const juries = Array.isArray(thesis && thesis.juries) ? thesis.juries : [];
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Estado de evaluación del borrador por el jurado.</p>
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
            </div>` : `<p class="text-[10px] text-slate-400 mt-3 text-center">Aún no se han asignado jurados para evaluar el borrador.</p>`}
        </div>`;
    }

    function renderStep11Query() {
        const obs = getObservations();
        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">
                Si el jurado emitió observaciones, descargue el informe y realice las
                correcciones correspondientes.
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
            </div>` : `<p class="text-[10px] text-slate-400 mb-3 text-center">No hay observaciones registradas en este momento.</p>`}
        </div>`;
    }

    function renderStep12Info() {
        return `
        <div class="bg-amber-50 rounded-xl p-5 border border-amber-100">
            <p class="text-sm text-amber-800 mb-4">
                Realice las correcciones solicitadas por el jurado en el borrador.
                El reglamento establece 15 días hábiles para subsanar las observaciones.
            </p>
            <ul class="list-disc list-inside text-sm text-slate-600 space-y-2">
                <li>Revise cada observación categoría por categoría.</li>
                <li>Corrija el contenido del borrador según los criterios del jurado.</li>
                <li>Prepare el borrador corregido para re-enviarlo a revisión.</li>
            </ul>
        </div>`;
    }

    function renderStep13Upload() {
        const doc = findDoc('BORRADOR_CORREGIDO');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Adjunte el borrador corregido con las observaciones levantadas atendidas.</p>
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="refresh-cw" class="w-5 h-5 text-amber-600"></i></div>
                    <p class="dropzone-title">Borrador corregido</p>
                    <p class="dropzone-hint">PDF o DOCX · Máx. 20 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="BORRADOR_CORREGIDO">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep14Action() {
        const hasCorregido = !!findDoc('BORRADOR_CORREGIDO');
        const stageStatus = stage2 ? stage2.status : 'pendiente';
        const canSubmit = stageStatus === 'observado' || stageStatus === 'en_proceso';

        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm text-slate-600 mb-4">Re-envíe el borrador corregido para nueva revisión del jurado.</p>
            ${!hasCorregido
                ? `<p class="text-[10px] text-amber-700 mt-3">Debe adjuntar el borrador corregido antes de enviar.</p>`
                : canSubmit
                    ? `<button type="button" class="btn btn-primary w-full" id="e2s14ResubmitBtn">
                        <i data-lucide="send" class="w-4 h-4"></i><span>Enviar borrador corregido a revisión</span>
                      </button>`
                    : `<span class="badge badge-primary">Etapa en revisión por el jurado</span>`}
        </div>`;
    }

    function renderStep15Query() {
        const stageStatus = stage2 ? stage2.status : 'pendiente';
        // "SUFICIENTE" (corregido de "suf por el jurado")
        const suficiencia = stageStatus === 'completado' ? 'SUFICIENTE' : 'PENDIENTE';
        return `
        <div class="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
            <p class="text-sm text-emerald-800 mb-4">Estado del dictamen final de suficiencia del borrador.</p>
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Dictamen de suficiencia</span>
                    <span class="badge ${stageStatus === 'completado' ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${esc(suficiencia)}
                    </span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Estado de la etapa</span>
                    <span class="badge ${stageStatus === 'completado' ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${esc(stageStatus)}
                    </span>
                </div>
            </div>
            ${stageStatus === 'completado' ? `
            <p class="text-[10px] text-emerald-700 mt-3">
                El borrador ha sido declarado SUFICIENTE. Puede continuar a la sustentación.
            </p>
            <button type="button" class="btn btn-outline w-auto mt-4" id="e2s15LoadBtn">
                <i data-lucide="refresh-cw" class="w-4 h-4"></i><span>Actualizar estado del dictamen</span>
            </button>` : `<p class="text-[10px] text-emerald-700 mt-3 text-center">El dictamen se registrará cuando el jurado apruebe el borrador.</p>`}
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
                        <span class="text-[10px] text-slate-400">${esc(doc.type || 'PDF')} · ${esc(doc.uploaded_at || '')}</span>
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
            window.StageChecklist.render('e2ChecklistList', 'e2ChecklistCount', stage2);
        }
    }

    function renderDocuments() {
        const section = document.getElementById('e2DocsSection');
        const list = document.getElementById('e2DocsList');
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
        return Array.isArray(stage2 ? stage2.observations : []) ? stage2.observations : [];
    }

    function renderObservations() {
        const section = document.getElementById('e2ObsSection');
        const list = document.getElementById('e2ObsList');
        const panel = document.getElementById('e2SubsanacionPanel');
        if (!section || !list) return;

        const obs = getObservations();
        const stageStatus = stage2 ? stage2.status : 'pendiente';
        // Vue de subsanación: izquierda = observaciones del jurado;
        // derecha = contador de subsanación + formulario de corrección.
        const show = obs.length > 0 || stageStatus === 'observado';
        if (section) section.classList.toggle('hidden', !show);
        if (list) list.innerHTML = window.ExpedienteUI
            ? window.ExpedienteUI.subsanacionFeedbackHtml(stage2, obs)
            : '';
        if (panel) panel.innerHTML = stageStatus === 'observado' && window.ExpedienteUI
            ? window.ExpedienteUI.subsanacionPanelHtml(stage2, { thesis }, 'e2')
            : '';
        UI.refreshIcons();
    }

    function renderTimeline(events) {
        const container = document.getElementById('e2Timeline');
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

    function renderDictamen() {
        const section = document.getElementById('e2DictamenSection');
        if (!section) return;
        if (stage2 && stage2.status === 'completado') {
            section.classList.remove('hidden');
        } else {
            section.classList.add('hidden');
        }
    }

    function attachActionListeners(stepN) {
        document.querySelectorAll('[data-file-input]').forEach(input => {
            input.onchange = async () => {
                if (!input.files[0]) return;
                const docType = input.dataset.docType || 'PDF_TESIS';
                const validacion = window.StageDocuments
                    ? window.StageDocuments.validateFile('BORRADOR', docType, input.files[0]) : null;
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
                    const data = await (stage2 && window.services?.documents?.uploadToStage
                        ? window.services.documents.uploadToStage(thesisId, stage2.id, input.files[0], { name: input.files[0].name, type: docType })
                        : window.services?.documents?.upload(thesisId, input.files[0], { name: input.files[0].name, type: docType }) || api.post('/documents/upload', fd));
                    if (data && data.error) { UI.notify(data.error || 'Error al subir', 'error'); }
                    else { UI.notify('Documento subido', 'success'); input.value = ''; await reload(); }
                } finally { UI.setLoading(btn, false); }
            };
        });

        const btn9 = document.getElementById('e2s9SendBtn');
        if (btn9) {
            btn9.onclick = async () => {
                if (!stage2) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'BORRADOR', (thesis && thesis.documents) || [],
                    { observado: stage2.status === 'observado' });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btn9, true, 'Enviando a revisión…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage2.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Enviado a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btn9, false); }
            };
        }

        const btn14 = document.getElementById('e2s14ResubmitBtn');
        if (btn14) {
            btn14.onclick = async () => {
                if (!stage2) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'BORRADOR', (thesis && thesis.documents) || [], { observado: true });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btn14, true, 'Re-enviando a revisión…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage2.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Re-enviado a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btn14, false); }
            };
        }

        const btn15 = document.getElementById('e2s15LoadBtn');
        if (btn15) btn15.onclick = reload;

        // Botón de la vista de subsanación (panel derecho de Observaciones).
        const btnSub = document.getElementById('e2SubsanacionSubmitBtn');
        if (btnSub) {
            btnSub.onclick = async () => {
                if (!stage2) { UI.notify('No se encontró la etapa', 'error'); return; }
                const faltan = window.StageDocuments.missingForStage(
                    'BORRADOR', (thesis && thesis.documents) || [], { observado: true });
                if (faltan.length) { UI.notify('Faltan documentos: ' + faltan.join(', '), 'error'); return; }
                UI.setLoading(btnSub, true, 'Enviando corrección…');
                try {
                    const res = await api.post(`/stages/thesis/${thesisId}/stages/${stage2.id}/submit`, {});
                    if (res.error) { UI.notify(res.error, 'error'); }
                    else { UI.notify(res.message || 'Corrección enviada a revisión', 'success'); await reload(); }
                } finally { UI.setLoading(btnSub, false); }
            };
        }

        const goBtn = document.getElementById('e2GoStage3');
        if (goBtn) {
            goBtn.onclick = () => { window.location.href = 'etapa3-sustentacion.php'; };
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