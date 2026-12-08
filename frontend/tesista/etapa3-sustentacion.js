/**
 * etapa3-sustentacion.js — Etapa 3: Sustentación de Tesis (Módulo Tesista).
 * Procedimiento: constancia de similitud, programación, sustentación,
 * calificación y acta.
 * Conecta con la API Flask (PostgreSQL) a través de proxy.php.
 */
'use strict';

const Etapa3Sustentacion = (() => {
    let thesisId = null;
    let role = 'TESISTA';
    let thesis = null;
    let stage2 = null;
    let stage3 = null;

    const STEPS = [
        { n: 1,  title: 'Ingresar a su expediente',                      type: 'info',  done: false },
        { n: 2,  title: 'Consultar el informe favorable del jurado',     type: 'query', done: false },
        { n: 3,  title: 'Preparar los documentos de sustentación',       type: 'info',  done: false },
        { n: 4,  title: 'Adjuntar las tres aprobaciones del jurado',      type: 'upload',done: false },
        { n: 5,  title: 'Adjuntar el recibo final de pago',               type: 'upload',done: false },
        { n: 6,  title: 'Presentar la solicitud de sustentación',         type: 'upload', done: false },
        { n: 7,  title: 'Consultar el estado de su solicitud',           type: 'query', done: false },
        { n: 8,  title: 'Consultar la resolución de programación de sustentación', type: 'query', done: false },
        { n: 9,  title: 'Visualizar fecha, hora y lugar',                type: 'query', done: false },
        { n: 10, title: 'Consultar los datos de los integrantes del jurado', type: 'query', done: false },
        { n: 11, title: 'Presentarse a la sustentación',                 type: 'info',  done: false },
        { n: 12, title: 'Consultar su calificación individual',          type: 'query', done: false },
        { n: 13, title: 'Consultar el acta de sustentación',             type: 'query', done: false },
    ];

    // Referencia documental de la etapa (la fuente de verdad es stage-documents.js).
    const REQUIRED_DOCS = [
        { key: 'SOLICITUD_SUSTENTACION', label: 'FUT completado y firmado', step: 6 },
        { key: 'RECIBO_SUSTENTACION',    label: 'Recibo final de pago',       step: 5 },
        { key: 'APROBACION_JURADO_1',    label: 'Aprobación del jurado 1',     step: 4 },
        { key: 'APROBACION_JURADO_2',    label: 'Aprobación del jurado 2',     step: 4 },
        { key: 'APROBACION_JURADO_3',    label: 'Aprobación del jurado 3',     step: 4 },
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
        thesis = (await loadThesisDetail(thesisId)) || flow.thesis;
        stage2 = flow.stages.find(s => s.order === 2) || null;
        stage3 = flow.stages.find(s => s.order === 3) || flow.stages[2];

        // Vista mínima: proceso → documentos a subir → jurados asignados.
        renderExpedienteHeader(flow);
        renderTeachers(thesis);
        renderActionPanel();
        renderContinuidad();

        window.UI.refreshIcons();
    }

    /** Detalle completo del expediente (incluye documentos y jurados). */
    async function loadThesisDetail(id) {
        try {
            const detail = await api.get(`/theses/${id}`);
            return (detail && !detail.error) ? detail : null;
        } catch (e) {
            return null;
        }
    }

    async function reload() {
        const flow = await api.get('/stages/my/flow');
        if (flow.error) return;
        thesisId = flow.thesis.id;
        thesis = (await loadThesisDetail(thesisId)) || flow.thesis;
        stage2 = flow.stages.find(s => s.order === 2) || null;
        stage3 = flow.stages.find(s => s.order === 3) || flow.stages[2];
        renderExpedienteHeader(flow);
        renderTeachers(thesis);
        renderActionPanel();
        renderContinuidad();
    }

    /** Asesor y jurado asignados al expediente. */
    function renderTeachers(t) {
        const box = document.getElementById('e3TeachersList');
        if (!box) return;
        const advisor = t && t.advisor_name ? t.advisor_name : 'Pendiente de designación';
        const juries = Array.isArray(t && t.juries) ? t.juries : [];
        const rows = [`<div class="list-item">
            <span class="badge badge-primary shrink-0">Asesor</span>
            <div class="min-w-0"><p class="text-sm font-semibold text-slate-800 truncate">${esc(advisor)}</p></div>
        </div>`];
        if (juries.length) {
            juries.forEach(j => rows.push(`<div class="list-item">
                <span class="badge badge-neutral shrink-0">${esc(j.role || 'Jurado')}</span>
                <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-800 truncate">${esc(j.teacher_name || 'Jurado')}</p>
                    <p class="text-[10px] text-slate-400">${esc(j.evaluation_status || 'Pendiente')}</p>
                </div>
            </div>`));
        } else {
            rows.push('<p class="text-xs text-slate-400">Jurado pendiente de designación.</p>');
        }
        box.innerHTML = rows.join('');
        UI.refreshIcons();
    }

    function renderExpedienteHeader(flow) {
        const root = document.getElementById('expedienteHeader');
        if (root && window.ExpedienteUI) {
            window.ExpedienteUI.renderHeader(root, flow, 'SUSTENTACION');
        }
    }

    function renderContinuidad() {
        const box = document.getElementById('e3Continuidad');
        const msg = document.getElementById('e3ContinuidadMsg');
        if (!box) return;

        const stage2Completed = Boolean(stage2 && stage2.status === 'completado');

        if (!stage2Completed) {
            box.classList.remove('hidden');
            msg.textContent = 'Debe completar la Etapa 2 (Borrador y Sustentación) con dictamen de suficiencia antes de acceder a esta etapa.';
            document.getElementById('e3ActionPanel')?.classList.add('hidden');
            document.getElementById('e3DocsSection')?.classList.add('hidden');
            document.getElementById('e3ProgramacionSection')?.classList.add('hidden');
            document.getElementById('e3JuradoSection')?.classList.add('hidden');
            document.getElementById('e3CalificacionSection')?.classList.add('hidden');
        } else {
            box.classList.add('hidden');
            document.getElementById('e3ActionPanel')?.classList.remove('hidden');
        }
    }

    function renderMeta(t) {
        const titleEl = document.getElementById('e3MetaTitle') || document.getElementById('e3Title');
        const codeEl = document.getElementById('e3MetaCode');
        const statusEl = document.getElementById('e3MetaStatus');
        const advisorEl = document.getElementById('e3MetaAdvisor');
        const membersEl = document.getElementById('e3Members');
        const subEl = document.getElementById('e3Subtitle');

        if (titleEl) titleEl.textContent = t.title || 'Sustentación de Tesis';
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
        const bar = document.getElementById('e3ProgressBar');
        const txt = document.getElementById('e3ProgressPct');
        const badge = document.getElementById('e3StatusBadge');
        const progText = document.getElementById('e3ProgressText');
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
            'REGISTRADO': 'badge-neutral', 'SUSTENTADO': 'badge-success'
        }[s] || 'badge-neutral';
    }

    function renderSteps() {
        const container = document.getElementById('e3StepsList');
        const counter = document.getElementById('e3StepCounter');
        const bar = document.getElementById('e3StepsBar');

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
        const docs = documentsForStage(stage3);
        const stageStatus = stage3 ? stage3.status : 'pendiente';
        const hasDefenseDate = !!thesis.defense_date;
        const hasDefenseResult = !!thesis.defense_result && thesis.defense_result !== 'PENDIENTE';
        const hasAct = !!thesis.defense_act_number;

        states[1] = thesisId ? 'completado' : 'pendiente';
        states[2] = (stageStatus === 'en_proceso' || stageStatus === 'en_revision' || stageStatus === 'completado') ? 'completado' : 'pendiente';
        states[3] = thesisId ? 'completado' : 'pendiente';
        states[4] = REQUIRED_DOCS.filter(d => d.step === 4).every(d => hasDoc(d.key))
            ? 'completado' : 'actual';
        states[5] = hasDoc('RECIBO_SUSTENTACION') ? 'completado' : 'pendiente';
        states[6] = hasDoc('SOLICITUD_SUSTENTACION') ? 'completado' : 'pendiente';
        states[7] = thesisId ? 'completado' : 'pendiente';
        states[8] = hasDefenseDate ? 'completado' : 'pendiente';
        states[9] = hasDefenseDate ? 'completado' : 'pendiente';
        states[10] = Array.isArray(thesis.juries) && thesis.juries.length > 0 ? 'completado' : 'pendiente';
        states[11] = hasDefenseDate ? 'completado' : 'pendiente';
        states[12] = hasDefenseResult ? 'completado' : 'pendiente';
        states[13] = hasAct ? 'completado' : 'pendiente';

        return states;
    }

    function renderActionPanel() {
        const container = document.getElementById('e3ActionPanel');
        if (!container) return;

        const status = stage3 ? stage3.status : 'pendiente';
        const observado = status === 'observado';
        const docs = documentsForStage(stage3);
        const plazoUsar = (observado && stage3 && stage3.deadline_subsanacion)
            ? stage3.deadline_subsanacion : (stage3 && stage3.deadline);

        const plazoHtml = window.StageDocuments ? window.StageDocuments.deadlineHtml(plazoUsar) : '';
        const faltan = window.StageDocuments
            ? window.StageDocuments.missingForStage('SUSTENTACION', docs, { observado }) : [];
        const aviso = faltan.length
            ? ''
            : (status === 'en_proceso' || status === 'observado')
                ? `<button type="button" class="btn btn-primary btn-sm" id="e3SubmitRequest">
                    <i data-lucide="send" class="w-4 h-4"></i>
                    <span>Enviar solicitud de sustentación</span>
                   </button>`
                : `<span class="badge badge-neutral">${
                    status === 'pendiente_secretaria'
                        ? 'Esperando autorización de Secretaría'
                        : status === 'en_revision'
                            ? 'En revisión por el jurado'
                            : 'Documentos completos'
                }</span>`;
        const docsHtml = window.StageDocuments
            ? window.StageDocuments.uploadFieldsHtml('SUSTENTACION', docs, {
                observado,
                stageStatus: status,
                requestKey: `${thesisId}:SUSTENTACION`,
                thesisId,
                stageId: stage3 && stage3.id,
                thesis,
                session: UI.session(),
                footerHtml: aviso
            })
            : '';

        container.innerHTML = `${plazoHtml}
            <section class="card card-pad space-y-4">
                ${docsHtml || '<p class="text-xs text-slate-400">No hay documentos configurados para esta etapa.</p>'}
            </section>`;
        UI.refreshIcons();
        attachActionListeners();
    }

    function documentsForStage(stage) {
        if (window.StageDocuments) return window.StageDocuments.documentsForStage(stage, thesis);
        return stage && Array.isArray(stage.documents) ? stage.documents : [];
    }

    function renderStep1Info() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm font-semibold text-slate-800">Etapa 3 · Sustentación</p>
        </div>`;
    }

    function renderStep2Query() {
        const stageStatus = stage3 ? stage3.status : 'pendiente';
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Dictamen de suficiencia</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s2Dictamen">${esc(stageStatus === 'completado' ? 'Favorable' : 'Pendiente')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Estado de la etapa</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s2Estado">${esc(stageStatus)}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Código expediente</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s2Code">${esc(thesis ? thesis.expediente_code : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Asesor</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s2Advisor">${esc(thesis ? thesis.advisor_name : '—')}</p>
                </div>
            </div>
        </div>`;
    }

    function renderStep3Info() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm font-semibold text-slate-800">Documentación final para la sustentación</p>
        </div>`;
    }

    function renderStep4Upload() {
        return REQUIRED_DOCS.filter(d => d.step === 4).map(required => {
            const doc = findDoc(required.key);
            return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-check-2" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">${esc(required.label)}</p>
                    <p class="dropzone-hint">PDF, DOC o DOCX · Máx. 150 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="${required.key}">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
        }).join('');
    }

    function renderStep5Upload() {
        const doc = findDoc('RECIBO_SUSTENTACION');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-text" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">Recibo final de pago</p>
                    <p class="dropzone-hint">PDF o DOCX · Máx. 150 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="RECIBO_SUSTENTACION">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep6Upload() {
        const doc = findDoc('SOLICITUD_SUSTENTACION');
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="field">
                <label class="dropzone" data-dropzone tabindex="0" role="button">
                    <div class="dropzone-icon"><i data-lucide="file-signature" class="w-5 h-5 text-[#14532d]"></i></div>
                    <p class="dropzone-title">FUT completado y firmado para sustentación</p>
                    <p class="dropzone-hint">PDF o DOCX · Máx. 150 MB</p>
                    <input type="file" accept=".pdf,.doc,.docx" data-file-input data-doc-type="SOLICITUD_SUSTENTACION">
                </label>
            </div>
            ${doc ? renderDocPreview(doc) : ''}
        </div>`;
    }

    function renderStep7Query() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Estado del expediente</span>
                    <span class="badge ${statusBadgeClass(thesis ? thesis.status : 'REGISTRADO')} text-[10px]">
                        ${esc((thesis && thesis.status) ? thesis.status.replace(/_/g, ' ') : '—')}
                    </span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Solicitud presentada</span>
                    <span class="badge ${hasDoc('SOLICITUD_SUSTENTACION') ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${hasDoc('SOLICITUD_SUSTENTACION') ? 'Registrada' : 'Pendiente'}
                    </span>
                </div>
            </div>
        </div>`;
    }

    function renderStep8Query() {
        const hasDate = !!thesis.defense_date;
        const actNum = thesis.defense_act_number || '—';
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Programación registrada</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s8Prog">${esc(hasDate ? 'Sí' : 'Pendiente')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">N.º Acta</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s8Acta">${esc(actNum)}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Fecha de sustentación</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s8Fecha">${esc(thesis.defense_date ? thesis.defense_date : '—')}</p>
                </div>
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mb-1">Lugar</p>
                    <p class="text-sm font-semibold text-slate-800" id="e3s8Lugar">${esc(thesis.defense_location || '—')}</p>
                </div>
            </div>
        </div>`;
    }

    function renderStep9Query() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="space-y-4">
                <div class="flex items-center gap-3">
                    <div class="shrink-0"><i data-lucide="calendar" class="w-5 h-5 text-[#14532d]"></i></div>
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-500 uppercase">Fecha</p>
                        <p class="text-lg font-bold text-slate-800" id="e3s9Fecha">${esc(thesis.defense_date ? thesis.defense_date : '—')}</p>
                    </div>
                </div>
                <div class="flex items-center gap-3">
                    <div class="shrink-0"><i data-lucide="clock" class="w-5 h-5 text-[#14532d]"></i></div>
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-500 uppercase">Hora</p>
                        <p class="text-lg font-bold text-slate-800" id="e3s9Hora">${extractHour(thesis.defense_date)}</p>
                    </div>
                </div>
                <div class="flex items-center gap-3">
                    <div class="shrink-0"><i data-lucide="map-pin" class="w-5 h-5 text-[#14532d]"></i></div>
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-500 uppercase">Lugar</p>
                        <p class="text-lg font-bold text-slate-800" id="e3s9Lugar">${esc(thesis.defense_location || 'Auditorio de Posgrado - Facultad de Psicología')}</p>
                    </div>
                </div>
                <div class="flex items-center gap-3">
                    <div class="shrink-0"><i data-lucide="video" class="w-5 h-5 text-[#14532d]"></i></div>
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-500 uppercase">Modalidad</p>
                        <p class="text-lg font-bold text-slate-800" id="e3s9Modalidad">${esc(thesis.defense_modality || 'PRESENCIAL')}</p>
                    </div>
                </div>
            </div>
        </div>`;
    }

    function extractHour(dateTimeStr) {
        if (!dateTimeStr) return '—';
        // Extraer solo la hora de "YYYY-MM-DD HH:MM"
        const match = dateTimeStr.match(/(\d{2}):(\d{2})$/);
        if (match) return `${match[1]}:${match[2]}`;
        return String(dateTimeStr);
    }

    function renderStep10Query() {
        const juries = Array.isArray(thesis && thesis.juries) ? thesis.juries : [];
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            ${juries.length ? `
            <div class="stack-sm">
                ${thesis.juries.map(j => `
                <div class="list-item border-b border-slate-100 last:border-0 pb-3">
                    <div class="flex items-center justify-between gap-3 min-w-0">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="avatar avatar-slate">${UI.initials(j.teacher_name || 'Jurado')}</div>
                            <div class="min-w-0">
                                <p class="text-sm font-bold text-slate-800 truncate">${esc(j.teacher_name || 'Jurado')}</p>
                                <span class="text-[10px] text-slate-400">${esc(j.role || 'Jurado')}</span>
                            </div>
                        </div>
                        <span class="badge ${String(j.evaluation_status || 'PENDIENTE').toUpperCase() === 'APROBADO' ? 'badge-success' : 'badge-neutral'} text-[10px] shrink-0">
                            ${esc(j.evaluation_status || 'Pendiente')}
                        </span>
                    </div>
                </div>`).join('')}
            </div>` : `<p class="text-[10px] text-slate-400 mt-3 text-center">Aún no se han asignado jurados para la sustentación.</p>`}
        </div>`;
    }

    function renderStep11Info() {
        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <p class="text-sm font-semibold text-slate-800">Sustentación</p>
        </div>`;
    }

    function renderStep12Query() {
        const hasResult = !!thesis.defense_result && thesis.defense_result !== 'PENDIENTE';
        const resultLabel = hasResult ? {
            'UNANIMIDAD': 'Aprobado por unanimidad',
            'MAYORIA': 'Aprobado por mayoría',
            'DESAPROBADO': 'Desaprobado'
        }[thesis.defense_result] || thesis.defense_result : 'Pendiente';
        const resultClass = thesis.defense_result === 'DESAPROBADO' ? 'text-red-600' : 'text-emerald-600';

        return `
        <div class="bg-slate-50 rounded-xl p-5 border border-slate-200">
            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Resultado de sustentación</span>
                    <span class="font-bold text-lg ${resultClass}">${esc(resultLabel)}</span>
                </div>
                ${thesis.defense_score !== null && thesis.defense_score !== undefined ? `
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Nota obtenida</span>
                    <span class="font-bold text-lg text-slate-800">${esc(thesis.defense_score)}</span>
                </div>` : ''}
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Nota mínima aprobatoria</span>
                    <span class="font-bold text-lg text-slate-800">14</span>
                </div>
            </div>
        </div>`;
    }

    function renderStep13Query() {
        const hasAct = !!thesis.defense_act_number;
        return `
        <div class="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
            <p class="text-sm text-emerald-800 mb-4">Estado del acta de sustentación.</p>
            <div class="space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Acta registrada</span>
                    <span class="badge ${hasAct ? 'badge-success' : 'badge-neutral'} text-[10px]">
                        ${esc(hasAct ? 'Sí' : 'Pendiente')}
                    </span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">N.º Acta</span>
                    <span class="font-semibold text-slate-800" id="e3s13ActaNum">${esc(thesis.defense_act_number || '—')}</span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-slate-500">Resultado</span>
                    <span class="font-semibold text-slate-800" id="e3s13Resultado">${esc(thesis.defense_result || '—')}</span>
                </div>
            </div>
            ${!hasAct ? `<p class="text-[10px] text-emerald-700 mt-3 text-center">El acta se registrará después de que el jurado firme el acta correspondiente.</p>` : ''}
        </div>`;
    }

    function renderProgramacion() {
        const section = document.getElementById('e3ProgramacionSection');
        if (!section) return;
        const hasDate = !!thesis.defense_date;
        if (hasDate) {
            section.classList.remove('hidden');
            document.getElementById('e3Fecha').textContent = thesis.defense_date || '—';
            document.getElementById('e3Hora').textContent = extractHour(thesis.defense_date);
            document.getElementById('e3Lugar').textContent = thesis.defense_location || 'Auditorio de Posgrado - Facultad de Psicología';
            document.getElementById('e3Modalidad').textContent = thesis.defense_modality || 'PRESENCIAL';
            document.getElementById('e3Resolucion').textContent = thesis.defense_act_number || '—';
            document.getElementById('e3EstadoProg').textContent = thesis.defense_result ? 'Realizada' : 'Programada';
        } else {
            // La etapa 3 sigue visible aunque Secretaría aún no programe:
            // el tesista debe poder consultar que está pendiente de fecha.
            section.classList.remove('hidden');
            document.getElementById('e3Fecha').textContent = 'Pendiente de programación';
            document.getElementById('e3Hora').textContent = '—';
            document.getElementById('e3Lugar').textContent = '—';
            document.getElementById('e3Modalidad').textContent = thesis.defense_modality || '—';
            document.getElementById('e3Resolucion').textContent = '—';
            document.getElementById('e3EstadoProg').textContent = 'Sin programar';
        }
    }

    function renderJurado() {
        const section = document.getElementById('e3JuradoSection');
        const list = document.getElementById('e3JuradoList');
        if (!section || !list) return;
        const juries = Array.isArray(thesis && thesis.juries) ? thesis.juries : [];
        if (juries.length) {
            section.classList.remove('hidden');
            list.innerHTML = juries.map(j => `
            <li class="list-item border-b border-slate-100 last:border-0 pb-3">
                <div class="flex items-center justify-between gap-3 min-w-0">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="avatar avatar-slate">${UI.initials(j.teacher_name || 'Jurado')}</div>
                        <div class="min-w-0">
                            <p class="text-sm font-bold text-slate-800 truncate">${esc(j.teacher_name || 'Jurado')}</p>
                            <span class="text-[10px] text-slate-400">${esc(j.role || 'Jurado')}</span>
                        </div>
                    </div>
                    <span class="badge ${String(j.evaluation_status || 'PENDIENTE').toUpperCase() === 'APROBADO' ? 'badge-success' : 'badge-neutral'} text-[10px] shrink-0">
                        ${esc(j.evaluation_status || 'Pendiente')}
                    </span>
                </div>
            </li>`).join('');
        } else {
            section.classList.add('hidden');
        }
    }

    function renderCalificacion() {
        const section = document.getElementById('e3CalificacionSection');
        if (!section) return;
        const hasResult = !!thesis.defense_result && thesis.defense_result !== 'PENDIENTE';
        const hasAct = !!thesis.defense_act_number;

        if (hasResult || hasAct) {
            section.classList.remove('hidden');
            const resultLabel = hasResult ? {
                'UNANIMIDAD': 'Aprobado por unanimidad',
                'MAYORIA': 'Aprobado por mayoría',
                'DESAPROBADO': 'Desaprobado'
            }[thesis.defense_result] || thesis.defense_result : 'Pendiente';
            document.getElementById('e3Calificacion').textContent = thesis.defense_score !== null && thesis.defense_score !== undefined ? thesis.defense_score : '—';
            document.getElementById('e3Resultado').textContent = resultLabel;
            document.getElementById('e3ActaNumero').textContent = thesis.defense_act_number || '—';
            document.getElementById('e3ActaFecha').textContent = thesis.defense_date || '—';
        } else {
            section.classList.add('hidden');
        }
    }

    function findDoc(key) {
        const docs = documentsForStage(stage3);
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
            window.StageChecklist.render('e3ChecklistList', 'e3ChecklistCount', stage3);
        }
    }

    function renderDocuments() {
        const section = document.getElementById('e3DocsSection');
        const list = document.getElementById('e3DocsList');
        if (!section || !list) return;

        const docs = documentsForStage(stage3);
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

    function attachActionListeners(stepN) {
        if (window.StageDocuments) {
            window.StageDocuments.bindUploadForms(document, () => async (file, docType) => {
                const meta = { name: file.name, type: docType };
                if (stage3 && window.services?.documents?.uploadToStage) {
                    return window.services.documents.uploadToStage(thesisId, stage3.id, file, meta);
                }
                if (window.services?.documents?.upload) {
                    return window.services.documents.upload(thesisId, file, meta);
                }
                const fd = new FormData();
                fd.append('file', file);
                fd.append('thesis_id', thesisId);
                fd.append('name', file.name);
                fd.append('type', docType);
                return api.post('/documents/upload', fd);
            }, reload);
        }

        document.querySelectorAll('[data-file-input]').forEach(input => {
            input.onchange = async () => {
                if (input.closest('[data-stage-request-form]')) return;
                if (!input.files[0]) return;
                const docType = input.dataset.docType || 'PDF_TESIS';
                const validacion = window.StageDocuments
                    ? window.StageDocuments.validateFile('SUSTENTACION', docType, input.files[0]) : null;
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
                if (stage3) fd.append('stage_id', stage3.id);
                const btn = input.closest('.doc-card-upload') || input.closest('.dropzone');
                const requestKey = input.closest('[data-stage-request-root]')?.dataset.requestKey;
                const requestWasOpen = !!input.closest('[data-stage-request-modal]')?.open;
                UI.setLoading(btn, true, 'Subiendo…');
                try {
                    const data = await (stage3 && window.services?.documents?.uploadToStage
                        ? window.services.documents.uploadToStage(thesisId, stage3.id, input.files[0], { name: input.files[0].name, type: docType })
                        : window.services?.documents?.upload(thesisId, input.files[0], { name: input.files[0].name, type: docType }) || api.post('/documents/upload', fd));
                    if (data && data.error) { UI.notify(data.error || 'Error al subir', 'error'); }
                    else {
                        UI.notify('Documento subido', 'success');
                        input.value = '';
                        await reload();
                        if (requestWasOpen && requestKey) window.StageDocuments.openRequest(requestKey);
                    }
                } finally { UI.setLoading(btn, false); }
            };
        });

        const submitRequestBtn = document.getElementById('e3SubmitRequest');
        if (submitRequestBtn) {
            submitRequestBtn.onclick = async () => {
                if (!stage3) {
                    UI.notify('No se encontró la etapa de sustentación', 'error');
                    return;
                }
                const faltan = window.StageDocuments.missingForStage(
                    'SUSTENTACION',
                    documentsForStage(stage3),
                    { observado: stage3.status === 'observado' }
                );
                if (faltan.length) {
                    UI.notify('Faltan documentos: ' + faltan.join(', '), 'error');
                    return;
                }
                UI.setLoading(submitRequestBtn, true, 'Enviando a revisión…');
                try {
                    const res = await api.post(
                        `/stages/thesis/${thesisId}/stages/${stage3.id}/submit`,
                        {}
                    );
                    if (res.error) UI.notify(res.error, 'error');
                    else {
                        UI.notify(res.message || 'Solicitud enviada a revisión', 'success');
                        await reload();
                    }
                } finally {
                    UI.setLoading(submitRequestBtn, false);
                }
            };
        }

        const btnActa = document.getElementById('e3DescargarActa');
        if (btnActa) {
            btnActa.onclick = async () => {
                if (!thesis.defense_act_number) {
                    UI.notify('El acta aún no está disponible', 'error');
                    return;
                }
                try {
                    const data = await api.get(`/theses/${thesisId}`);
                    if (data && data.error) throw new Error(data.error);
                    const actNum = data.defense_act_number || `acta_${thesisId}`;
                    const content = `ACTA DE SUSTENTACIÓN\nNúmero: ${actNum}\nTesis: ${data.title}\nTesista: ${data.author}\nFecha: ${data.defense_date}\nResultado: ${data.defense_result}\nNota: ${data.defense_score || '—'}\n`;
const blob = new Blob([content], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${actNum}.txt`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                } catch (e) {
                    UI.notify('No se pudo descargar el acta', 'error');
                }
            };
        }
    }

    function showNoThesis(msg) {
        const root = document.querySelector('main > div.max-w-3xl') || document.querySelector('main > div');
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
