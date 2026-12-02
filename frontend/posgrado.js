/**
 * posgrado.js — Módulo Posgrado Psicología (6 pestañas según Manual de Procedimientos).
 * Conecta con la API Flask a través de proxy.php.
 *
 * Pestañas:
 *  1 Mesa de Partes y Registro   -> POST /api/theses/
 *  2 Asignación y Resoluciones   -> GET /api/theses/teachers-matrix, /api/theses/{id}/resolution
 *  3 Revisión y Dictamen         -> POST /api/observations/...
 *  4 Seguimiento y Plagio        -> POST /api/theses/{id}/turnitin, /ethics, /meetings
 *  5 Sustentaciones y Actas      -> POST /api/theses/{id}/schedule-defense, /defense-act
 *  6 Reportes e Informes         -> GET /api/theses/, /api/reports/overview
 */
'use strict';

const Posgrado = (() => {
    let theses = [];
    let teachers = [];
    let activeTab = 'tab-registro';

    /* ------------------------------------------------------------------ */
    /* Inicialización                                                     */
    /* ------------------------------------------------------------------ */
    async function init() {
        setupTabs();
        await loadAllData();
        renderTeachersMatrix();
        renderExpedientesTable();
        renderKpis();
        switchTab(activeTab);
    }

    function setupTabs() {
        const tabs = Array.from(document.querySelectorAll('[data-tab]'));
        tabs.forEach((btn, idx) => {
            btn.addEventListener('click', () => switchTab(btn.dataset.tab));
            btn.addEventListener('keydown', (e) => {
                let next = null;
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(idx + 1) % tabs.length];
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(idx - 1 + tabs.length) % tabs.length];
                if (e.key === 'Home') next = tabs[0];
                if (e.key === 'End') next = tabs[tabs.length - 1];
                if (next) { e.preventDefault(); switchTab(next.dataset.tab); next.focus(); }
            });
        });
    }

    function switchTab(tabId) {
        // Ocultar todos los paneles
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
        document.querySelectorAll('[data-tab]').forEach(b => {
            const active = b.dataset.tab === tabId;
            b.classList.toggle('border-[#14532d]', active);
            b.classList.toggle('text-[#166534]', active);
            b.classList.toggle('border-transparent', !active);
            b.classList.toggle('text-slate-600', !active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.setAttribute('tabindex', active ? '0' : '-1');
        });
        document.querySelectorAll('.tab-panel').forEach(p => p.setAttribute('aria-hidden', p.id === tabId ? 'false' : 'true'));
        const panel = document.getElementById(tabId);
        const btn = document.querySelector(`[data-tab="${tabId}"]`);
        if (panel) panel.classList.remove('hidden');
        if (btn) { try { btn.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); } catch (_) {} }
        activeTab = tabId;
        if (tabId === 'tab-asignacion') renderTeachersMatrix();
        if (tabId === 'tab-reportes') renderKpis();
    }

    /* ------------------------------------------------------------------ */
    /* Carga de datos                                                     */
    /* ------------------------------------------------------------------ */
    async function loadAllData() {
        try {
            const [tList, tMatrix] = await Promise.all([
                api.get('/theses/'),
                api.get('/theses/teachers-matrix')
            ]);
            if (!tList.error) theses = tList;
            if (!tMatrix.error) teachers = tMatrix;
            renderResolutionSelect();
            renderRevisionSelect();
            renderSeguimientoSelect();
            renderDefenseSelect();
            renderExpedientesTable();
            renderKpis();
        } catch (e) {
            console.error('[Posgrado] Error cargando datos:', e.message);
        }
    }

    /* ------------------------------------------------------------------ */
    /* Pestaña 1 — Mesa de Partes y Registro                              */
    /* ------------------------------------------------------------------ */
    window.handleCreateExpediente = async function (event) {
        event.preventDefault();
        const btn = document.getElementById('btnSubmitExpediente');
        UI.setLoading(btn, true, 'Registrando…');

        const payload = {
            title: document.getElementById('expTitle').value.trim(),
            student_user_id: Number(document.getElementById('expStudentId').value),
            program_type: document.getElementById('expProgramType').value,
            research_line: document.getElementById('expResearchLine').value,
            stage: 1
        };

        try {
            const res = await api.post('/theses/', payload);
            if (res.error) {
                UI.notify(`Error: ${res.error}`, 'error');
            } else {
                UI.notify('Expediente registrado y CUT generado', 'success');
                document.getElementById('newExpedienteForm').reset();
                await loadAllData();
            }
        } catch (e) {
            UI.notify(e.message || 'Error al registrar', 'error');
        } finally {
            UI.setLoading(btn, false);
        }
    };

    window.filterExpTable = function () {
        const term = document.getElementById('searchExpTable')?.value?.toLowerCase() || '';
        const stage = document.getElementById('filterStageTable')?.value || '';
        const tbody = document.getElementById('expedientesTableBody');
        if (!tbody) return;

        const filtered = theses.filter(t => {
            const matchTerm = !term
                || String(t.title || '').toLowerCase().includes(term)
                || String(t.author || '').toLowerCase().includes(term)
                || String(t.expediente_code || '').toLowerCase().includes(term);
            const matchStage = !stage || String(t.stage) === stage;
            return matchTerm && matchStage;
        });

        renderTableRows(filtered, tbody);
    };

    function renderExpedientesTable() {
        const tbody = document.getElementById('expedientesTableBody');
        const badge = document.getElementById('expTotalBadge');
        if (!tbody) return;
        if (badge) badge.textContent = theses.length;
        renderTableRows(theses, tbody);
    }

    function renderTableRows(list, tbody) {
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">No se encontraron expedientes.</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map(t => {
            const stageLabel = {
                1: 'Etapa 1: Registro',
                2: 'Etapa 2: Resolución',
                3: 'Etapa 3: Dictamen',
                4: 'Etapa 4: Ética/Plagio',
                5: 'Etapa 5: Sustentación',
                6: 'Etapa 6: Grado'
            }[t.stage] || `Etapa ${t.stage}`;
            return `
            <tr>
                <td class="font-mono font-semibold text-slate-800">${UI.escapeHTML(t.expediente_code || `CUT-${t.id}`)}</td>
                <td class="truncate max-w-[14rem]">${UI.escapeHTML(t.author || '—')}</td>
                <td class="truncate max-w-[24rem]">${UI.escapeHTML(t.title || '—')} <span class="text-[10px] text-slate-400 block">(${UI.escapeHTML(t.research_line || '—')})</span></td>
                <td><span class="badge badge-primary text-[10px]">${UI.escapeHTML(stageLabel)}</span></td>
                <td>${UI.statusBadge(t.status)}</td>
                <td class="text-right"><a href="../tesis/detalle.php?id=${t.id}" class="btn btn-outline btn-sm text-xs">Ver</a></td>
            </tr>`;
        }).join('');
        UI.refreshIcons();
    }

    /* ------------------------------------------------------------------ */
    /* Pestaña 2 — Asignación y Resoluciones                              */
    /* ------------------------------------------------------------------ */
    async function renderTeachersMatrix() {
        const container = document.getElementById('teachersMatrixList');
        if (!container) return;
        if (!teachers.length) {
            container.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Sin docentes registrados.</p>';
            return;
        }
        container.innerHTML = teachers.map(t => `
        <div class="list-item text-xs">
            <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900 truncate">${UI.escapeHTML(t.name)}</p>
                <p class="text-[10px] text-slate-500">${UI.escapeHTML(t.teacher_code)} · ${UI.escapeHTML(t.research_line)}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="badge ${t.is_overloaded ? 'badge-danger' : 'badge-success'} text-[10px]">
                    ${t.is_overloaded ? 'Sobrecargado' : 'Disponible'}
                </span>
                <span class="text-[10px] text-slate-400">${t.active_advising_count}/${t.max_advising_capacity}</span>
            </div>
        </div>`).join('');
        UI.refreshIcons();
    }

    async function renderResolutionSelect() {
        const select = document.getElementById('resThesisSelect');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccione un expediente registrado...</option>' +
            theses.map(t => `<option value="${t.id}">${UI.escapeHTML(t.expediente_code || t.id)} · ${UI.escapeHTML((t.title || '').substring(0, 40))}</option>`).join('');
    }

    window.loadResolutionPreview = async function () {
        const id = document.getElementById('resThesisSelect')?.value;
        if (!id) return;
        try {
            const res = await api.get(`/theses/${id}/resolution`);
            if (res.error) return;
            document.getElementById('resPaperNumber').textContent = `RESOLUCIÓN DECANAL N° ${res.resolution_number || '000-2026'}`;
            document.getElementById('resPaperDate').textContent = res.date || '—';
            document.getElementById('resPaperAuthor').textContent = res.author || '—';
            document.getElementById('resPaperTitle').textContent = res.title || '—';
            document.getElementById('resPaperAdvisor').textContent = res.advisor_name || 'Por designar';
            const list = document.getElementById('resPaperJuryList');
            if (list && Array.isArray(res.juries)) {
                list.innerHTML = res.juries.map(j => `<li>${UI.escapeHTML(j.role || 'Jurado')}: ${UI.escapeHTML(j.name)}</li>`).join('');
            }
        } catch (e) { console.error(e); }
    };

    window.printResolutionPreview = function () {
        window.print();
    };

    /* ------------------------------------------------------------------ */
    /* Pestaña 3 — Revisión y Dictamen                                    */
    /* ------------------------------------------------------------------ */
    async function renderRevisionSelect() {
        const select = document.getElementById('revThesisSelect');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccionar expediente a evaluar...</option>' +
            theses.map(t => `<option value="${t.id}">${UI.escapeHTML(t.expediente_code || t.id)} · ${UI.escapeHTML((t.title || '').substring(0, 40))}</option>`).join('');
    }

    window.loadRevisionDetails = async function () {
        const id = document.getElementById('revThesisSelect')?.value;
        if (!id) return;
        try {
            const t = await api.get(`/theses/${id}`);
            if (t.error) return;
            document.getElementById('revDocName').textContent = t.title || 'Expediente';
            document.getElementById('revDocMeta').textContent = `${t.expediente_code || '—'} · ${t.author || '—'}`;
            const link = document.getElementById('revDocDownloadLink');
            const doc = (t.documents && t.documents[0]) || null;
            if (doc) {
                link.classList.remove('hidden');
                link.href = `../proxy.php?path=/api/documents/file/${doc.id}&download=1`;
            }
        } catch (e) { console.error(e); }
    };

    window.handleAddObservation = async function (event) {
        event.preventDefault();
        const thesisId = document.getElementById('revThesisSelect')?.value;
        if (!thesisId) { UI.notify('Seleccione un expediente', 'error'); return; }
        const content = document.getElementById('obsDescInput')?.value.trim();
        if (!content) { UI.notify('Ingrese la observación', 'error'); return; }
        try {
            const res = await api.post(`/stages/thesis/${thesisId}/stages/1/observations`, {
                content, category: 'general'
            });
            if (res.error) { UI.notify(res.error, 'error'); }
            else { UI.notify('Observación registrada', 'success'); document.getElementById('addObservationForm')?.reset(); }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    window.submitVerdict = async function (decision) {
        const thesisId = document.getElementById('revThesisSelect')?.value;
        if (!thesisId) { UI.notify('Seleccione un expediente', 'error'); return; }
        if (!window.confirm(`¿Registrar dictamen como "${decision}"?`)) return;
        try {
            const res = await api.post(`/stages/thesis/${thesisId}/stages/1/review`, {
                decision, observacion: '', category: 'general'
            });
            if (res.error) { UI.notify(res.error, 'error'); }
            else { UI.notify(`Dictamen "${decision}" registrado`, 'success'); await loadAllData(); }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    window.generateAptitudeReport = function () {
        UI.notify('Informe de aptitud generado (plantilla disponible en la resolución decanal)', 'info');
    };

    /* ------------------------------------------------------------------ */
    /* Pestaña 4 — Seguimiento, Ética y Antiplagio                        */
    /* ------------------------------------------------------------------ */
    async function renderSeguimientoSelect() {
        const select = document.getElementById('segThesisSelect');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccionar expediente...</option>' +
            theses.map(t => `<option value="${t.id}">${UI.escapeHTML(t.expediente_code || t.id)} · ${UI.escapeHTML((t.title || '').substring(0, 40))}</option>`).join('');
    }

    window.handleSaveTurnitin = async function (event) {
        event.preventDefault();
        const id = document.getElementById('segThesisSelect')?.value;
        if (!id) { UI.notify('Seleccione un expediente', 'error'); return; }
        const pct = parseFloat(document.getElementById('turnitinPercentInput')?.value || '0');
        if (isNaN(pct)) { UI.notify('Porcentaje inválido', 'error'); return; }
        try {
            const res = await api.post(`/theses/${id}/turnitin`, { percentage: pct });
            if (res.error) { UI.notify(res.error, 'error'); }
            else {
                document.getElementById('turnitinPercentDisplay').textContent = `${res.percentage}%`;
                document.getElementById('turnitinStatusBadge').textContent = res.status;
                document.getElementById('turnitinStatusBadge').className = `badge ${res.status === 'APROBADO' ? 'badge-success' : 'badge-warning'} text-xs`;
                UI.notify('Informe Turnitin guardado', 'success');
            }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    window.handleSaveEthics = async function () {
        const id = document.getElementById('segThesisSelect')?.value;
        if (!id) { UI.notify('Seleccione un expediente', 'error'); return; }
        const checklist = {
            consentimiento: document.getElementById('checkConsent')?.checked,
            privacidad: document.getElementById('checkPrivacy')?.checked,
            comite_etica: document.getElementById('checkCommittee')?.checked
        };
        const approved = Object.values(checklist).every(Boolean);
        try {
            const res = await api.post(`/theses/${id}/ethics`, { approved, checklist });
            if (res.error) { UI.notify(res.error, 'error'); }
            else {
                document.getElementById('ethicsStatusBadge').textContent = approved ? 'Aprobado' : 'Pendiente';
                document.getElementById('ethicsStatusBadge').className = `badge ${approved ? 'badge-success' : 'badge-warning'} text-xs`;
                UI.notify('Dictamen ético guardado', 'success');
            }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    window.handleCreateMeeting = async function (event) {
        event.preventDefault();
        const id = document.getElementById('segThesisSelect')?.value;
        if (!id) { UI.notify('Seleccione un expediente', 'error'); return; }
        const agreement = document.getElementById('meetingAgreementInput')?.value.trim();
        if (!agreement) { UI.notify('Ingrese los acuerdos de la reunión', 'error'); return; }
        try {
            const res = await api.post(`/theses/${id}/meetings`, {
                agreement, meeting_date: document.getElementById('meetingDateInput')?.value
            });
            if (res.error) { UI.notify(res.error, 'error'); }
            else { UI.notify('Sesión registrada en bitácora', 'success'); document.getElementById('newMeetingForm')?.reset(); }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    /* ------------------------------------------------------------------ */
    /* Pestaña 5 — Sustentaciones y Actas                                 */
    /* ------------------------------------------------------------------ */
    async function renderDefenseSelect() {
        const select = document.getElementById('defThesisSelect');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccione tesis lista para sostener...</option>' +
            theses.filter(t => t.status === 'APROBADO')
                .map(t => `<option value="${t.id}">${UI.escapeHTML(t.expediente_code || t.id)} · ${UI.escapeHTML((t.title || '').substring(0, 40))}</option>`).join('');
    }

    window.loadDefenseDetails = function () {
        // Los detalles se cargan al crear la defensa; se deja para futura ampliación.
    };

    window.handleScheduleDefense = async function (event) {
        event.preventDefault();
        const id = document.getElementById('defThesisSelect')?.value;
        if (!id) { UI.notify('Seleccione un expediente', 'error'); return; }
        const defense_date = document.getElementById('defDateTime')?.value;
        if (!defense_date) { UI.notify('Ingrese fecha y hora', 'error'); return; }
        try {
            const res = await api.post(`/theses/${id}/schedule-defense`, {
                defense_date,
                modality: document.getElementById('defModality')?.value || 'PRESENCIAL',
                location: document.getElementById('defLocation')?.value || ''
            });
            if (res.error) { UI.notify(res.error, 'error'); }
            else { UI.notify('Sustentación programada', 'success'); document.getElementById('scheduleDefenseForm')?.reset(); await loadAllData(); }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    window.handleSignDefenseAct = async function (event) {
        event.preventDefault();
        const id = document.getElementById('defThesisSelect')?.value;
        if (!id) { UI.notify('Seleccione un expediente', 'error'); return; }
        const result = document.getElementById('defResultSelect')?.value;
        const score = parseFloat(document.getElementById('defScoreInput')?.value || '0');
        if (!result) { UI.notify('Seleccione el veredicto', 'error'); return; }
        try {
            const res = await api.post(`/theses/${id}/defense-act`, { result, score });
            if (res.error) { UI.notify(res.error, 'error'); }
            else {
                document.getElementById('actaStatusBadge').textContent = 'Emitida';
                document.getElementById('actaStatusBadge').className = 'badge badge-success text-xs';
                UI.notify(`Acta emitida: ${res.act_number}`, 'success');
                await loadAllData();
            }
        } catch (e) { UI.notify(e.message || 'Error', 'error'); }
    };

    /* ------------------------------------------------------------------ */
    /* Pestaña 6 — Reportes e Informes                                    */
    /* ------------------------------------------------------------------ */
    async function renderKpis() {
        try {
            const data = await api.get('/reports/overview');
            if (data.error) return;
            const total = data.total_theses ?? theses.length;
            const byStatus = data.by_status || {};
            const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
            set('kpiActiveCount', total);
            set('kpiApprovedCount', byStatus.APROBADO ?? 0);
            set('kpiInReviewCount', byStatus.EN_REVISION ?? 0);
            set('kpiAvgDays', data.avg_days ?? '—');
            renderStagesTable(data);
        } catch (e) { console.error(e); }
    }

    function renderStagesTable(data) {
        const tbody = document.getElementById('stagesTableBody');
        if (!tbody) return;
        const rows = [
            { label: 'Etapa 1: Registro', count: theses.filter(t => t.stage === 1).length },
            { label: 'Etapa 2: Resolución', count: theses.filter(t => t.stage === 2).length },
            { label: 'Etapa 3: Dictamen', count: theses.filter(t => t.stage === 3).length },
            { label: 'Etapa 4: Ética/Plagio', count: theses.filter(t => t.stage === 4).length },
            { label: 'Etapa 5: Sustentación', count: theses.filter(t => t.stage === 5).length },
            { label: 'Etapa 6: Grado', count: theses.filter(t => t.stage === 6).length }
        ];
        tbody.innerHTML = rows.map(r => `
        <tr>
            <td>${UI.escapeHTML(r.label)}</td>
            <td class="text-center">${r.count}</td>
            <td class="text-center">—</td>
            <td class="text-center">—</td>
        </tr>`).join('');
    }

    window.exportMarkdownReport = function () {
        const lines = [
            '# Reporte UNHEVAL - Gestión de Tesis',
            `Generado: ${new Date().toLocaleString('es-PE')}`,
            '',
            `## Resumen`,
            `- Total de tesis: ${theses.length}`,
            `- Por etapa: ${Object.entries(theses.reduce((acc, t) => { acc[t.stage] = (acc[t.stage] || 0) + 1; return acc; }, {})).map(([k,v]) => `Etapa ${k}: ${v}`).join(', ')}`,
            '',
            '## Expedientes',
            '| CUT | Tesista | Título | Etapa | Estado |',
            '|-----|---------|--------|-------|--------|',
            ...theses.map(t => `| ${t.expediente_code || t.id} | ${t.author || '—'} | ${t.title || '—'} | Etapa ${t.stage} | ${t.status || '—'} |`)
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reporte-tesis-unheval-${new Date().toISOString().slice(0, 10)}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    window.exportCsvReport = function () {
        const header = 'CUT,Tesista,Título,Etapa,Estado,Línea de Investigación';
        const rows = theses.map(t => [
            t.expediente_code || t.id,
            t.author || '',
            (t.title || '').replace(/,/g, ' '),
            t.stage,
            t.status || '',
            t.research_line || ''
        ].join(','));
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `teses-unheval-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    /* ------------------------------------------------------------------ */
    /* API pública                                                        */
    /* ------------------------------------------------------------------ */
    // Expone también los handlers que el HTML llama directamente (onclick/onchange).
    window.loadSeguimientoData = renderSeguimientoSelect;

    return { init, loadAllData, switchTab };
})();

document.addEventListener('DOMContentLoaded', () => {
    Posgrado.init();
});
