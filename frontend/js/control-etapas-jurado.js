/**
 * control-etapas-jurado.js — Control por etapa de las tesis asignadas al jurado.
 * Datos: GET /api/stages/docente/mis-tesis + GET /api/theses/ (mi dictamen).
 */
(function (window) {
    'use strict';

    const ROOT_ID = 'controlEtapasJurado';
    let ALL = [];
    let timer = null;

    const STATUS = {
        pendiente:   { label: 'Pendiente',   badge: 'badge-neutral' },
        en_proceso:  { label: 'En proceso',  badge: 'badge-primary' },
        en_revision: { label: 'En revisión', badge: 'badge-warning' },
        observado:   { label: 'Observado',   badge: 'badge-danger' },
        completado:  { label: 'Aprobado',    badge: 'badge-success' },
    };
    const DICTAMEN = { APROBADO: 'badge-success', OBSERVADO: 'badge-warning', RECHAZADO: 'badge-danger' };

    function esc(v) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(v ?? '');
        return String(v ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function currentStageOf(row) {
        const stages = Array.isArray(row.stages) ? row.stages : [];
        return stages.find(s => s.status !== 'completado') || stages[stages.length - 1] || null;
    }

    function stageCell(stage) {
        if (!stage) return '<td class="text-slate-300">—</td>';
        const st = STATUS[stage.status] || STATUS.pendiente;
        const tip = `${stage.name || ''} · Docs ${stage.documents || 0} · Obs ${stage.observations || 0}`;
        return `<td title="${esc(tip)}">
            <span class="badge ${st.badge}">${esc(st.label)}</span>
            ${stage.observations ? `<span class="block text-[10px] text-slate-400 mt-0.5">${stage.observations} obs.</span>` : ''}
        </td>`;
    }

    function deadlineBadge(stage) {
        const d = stage && stage.deadline;
        if (!d || !d.label) return '<span class="text-slate-300 text-[11px]">—</span>';
        const tone = d.color === 'VENCIDO' ? 'badge-danger'
            : (d.state === 'POR_VENCER' || d.color === 'POR_VENCER') ? 'badge-warning' : 'badge-success';
        return `<span class="badge ${tone}">${esc(d.label)}</span>`;
    }

    function rowHtml(row) {
        const t = row.thesis || {};
        const stages = Array.isArray(row.stages) ? row.stages : [];
        const byOrder = n => stages.find(s => s.order === n) || null;
        const cur = currentStageOf(row);
        const stageCode = cur ? cur.code : 'PROYECTO';
        const dict = t.my_evaluation_status || t.evaluation_status || '';
        const dictBadge = dict
            ? `<span class="badge ${DICTAMEN[dict] || 'badge-neutral'}">${esc(dict)}</span>`
            : '<span class="text-slate-300 text-[11px]">Sin dictamen</span>';
        const code = t.expediente_code || t.cut_code || ('EXP-' + t.id);

        return `<tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">${esc(code)}</td>
            <td><span class="font-semibold truncate block max-w-[10rem]" title="${esc(t.author || '')}">${esc(t.author || '—')}</span></td>
            <td class="cell-title"><span class="truncate block max-w-[16rem]" title="${esc(t.title || '')}">${esc(t.title || 'Sin título')}</span></td>
            ${stageCell(byOrder(1))}${stageCell(byOrder(2))}${stageCell(byOrder(3))}
            <td>${dictBadge}</td>
            <td>${deadlineBadge(cur)}</td>
            <td class="col-actions is-wrap">
                <a href="detalle.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(stageCode)}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="14" height="14"></i><span>Detalle</span>
                </a>
                <a href="evaluacion.php?id=${encodeURIComponent(t.id)}&stage=${encodeURIComponent(stageCode)}" class="btn btn-primary btn-sm">
                    <i data-lucide="clipboard-check" width="14" height="14"></i><span>Evaluar</span>
                </a>
            </td>
        </tr>`;
    }

    function applyFilters() {
        const tbody = document.getElementById('cejBody');
        if (!tbody) return;
        const term = (document.getElementById('cejSearch')?.value || '').trim().toLowerCase();
        const stageF = (document.getElementById('cejStageFilter')?.value || '').trim();
        const statusF = (document.getElementById('cejStatusFilter')?.value || '').trim();
        const list = ALL.filter(r => {
            const t = r.thesis || {};
            const cur = currentStageOf(r);
            const okTerm = !term || [t.expediente_code, t.cut_code, t.author, t.title]
                .some(v => String(v || '').toLowerCase().includes(term));
            const okStage = !stageF || (cur && cur.code === stageF);
            const okStatus = !statusF || (cur && cur.status === statusF);
            return okTerm && okStage && okStatus;
        });
        const counter = document.getElementById('cejCount');
        if (counter) counter.textContent = list.length;
        tbody.innerHTML = list.length
            ? list.map(rowHtml).join('')
            : '<tr><td colspan="9" class="text-center text-slate-400 py-6">No hay tesis asignadas con esos filtros.</td></tr>';
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    function renderKpis() {
        const total = ALL.length;
        const porRevision = ALL.filter(r => {
            const c = currentStageOf(r);
            return c && (c.status === 'en_revision' || c.status === 'observado');
        }).length;
        const observadas = ALL.filter(r => (r.stages || []).some(s => (s.observations || 0) > 0)).length;
        const dictamenes = ALL.filter(r => !!(r.thesis || {}).my_evaluation_status).length;
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('cejKpiTotal', total);
        set('cejKpiRevision', porRevision);
        set('cejKpiObservadas', observadas);
        set('cejKpiDictamenes', dictamenes);
    }

    function renderShell() {
        const root = document.getElementById(ROOT_ID);
        root.innerHTML = `
        <section class="space-y-4">
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="card p-4"><p class="eyebrow">Asignadas</p><p class="text-2xl font-black text-slate-900" id="cejKpiTotal">0</p></div>
                <div class="card p-4"><p class="eyebrow">Por revisar / observadas</p><p class="text-2xl font-black text-amber-600" id="cejKpiRevision">0</p></div>
                <div class="card p-4"><p class="eyebrow">Con observaciones</p><p class="text-2xl font-black text-red-600" id="cejKpiObservadas">0</p></div>
                <div class="card p-4"><p class="eyebrow">Mis dictámenes</p><p class="text-2xl font-black text-emerald-600" id="cejKpiDictamenes">0</p></div>
            </div>
            <div class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="layout-grid" class="w-4 h-4 text-slate-500"></i>
                        Control por etapa <span class="badge badge-neutral" id="cejCount">0</span>
                    </div>
                    <div class="row gap-2 row-wrap">
                        <input type="search" id="cejSearch" class="input" style="min-width:14rem"
                               placeholder="Buscar expediente, tesista o título…" aria-label="Buscar tesis">
                        <select id="cejStageFilter" class="select" style="width:auto" aria-label="Filtrar por etapa">
                            <option value="">Todas las etapas</option>
                            <option value="PROYECTO">1. Proyecto</option>
                            <option value="BORRADOR">2. Borrador</option>
                            <option value="SUSTENTACION">3. Sustentación</option>
                        </select>
                        <select id="cejStatusFilter" class="select" style="width:auto" aria-label="Filtrar por estado">
                            <option value="">Todos los estados</option>
                            <option value="pendiente">Pendiente</option>
                            <option value="en_proceso">En proceso</option>
                            <option value="en_revision">En revisión</option>
                            <option value="observado">Observado</option>
                            <option value="completado">Aprobado</option>
                        </select>
                    </div>
                </div>
                <div class="table-wrap">
                    <table class="table is-compact">
                        <thead><tr>
                            <th>Expediente</th><th>Tesista</th><th>Título</th>
                            <th>Etapa 1</th><th>Etapa 2</th><th>Etapa 3</th>
                            <th>Mi dictamen</th><th>Plazo</th><th class="col-actions">Acciones</th>
                        </tr></thead>
                        <tbody id="cejBody">
                            <tr><td colspan="9" class="text-center text-slate-400 py-6"><span class="spinner"></span> Cargando…</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>`;
        document.getElementById('cejSearch')?.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(applyFilters, 120);
        });
        document.getElementById('cejStageFilter')?.addEventListener('change', applyFilters);
        document.getElementById('cejStatusFilter')?.addEventListener('change', applyFilters);
    }

    window.ControlEtapasJurado = {
        async load() {
            const root = document.getElementById(ROOT_ID);
            if (!root) return;
            const [rows, theses] = await Promise.all([
                api.get('/stages/docente/mis-tesis'),
                api.get('/theses/'),
            ]);
            if (!Array.isArray(rows)) {
                root.innerHTML = '<div class="card card-pad text-center text-slate-500 py-6">No se pudo cargar el control de etapas.</div>';
                return;
            }
            ALL = rows;
            const byId = new Map();
            if (Array.isArray(theses)) theses.forEach(t => byId.set(String(t.id), t));
            ALL.forEach(r => {
                const t = byId.get(String(r.thesis && r.thesis.id));
                if (t) r.thesis.my_evaluation_status = t.my_evaluation_status;
            });
            if (!ALL.every(r => Array.isArray(r.stages) && r.stages.length)) {
                await Promise.all(ALL.map(async r => {
                    try {
                        const flow = await api.get(`/stages/thesis/${r.thesis.id}/flow`);
                        if (flow && Array.isArray(flow.stages)) {
                            r.stages = flow.stages.map(s => ({
                                code: s.code, name: s.name, order: s.order, status: s.status,
                                deadline: s.deadline, submitted_at: s.submitted_at, completed_at: s.completed_at,
                                documents: (s.documents || []).length,
                                observations: (s.observations || []).length,
                                checklist_complete: !!(s.checklist && s.checklist.complete),
                            }));
                        }
                    } catch (_e) { /* se deja vacío */ }
                }));
            }
            renderShell();
            renderKpis();
            applyFilters();
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById(ROOT_ID)) window.ControlEtapasJurado.load();
    });
})(window);
