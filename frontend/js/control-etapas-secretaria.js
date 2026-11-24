/**
 * control-etapas-secretaria.js — Panel de control por etapa (Secretaría).
 * Muestra todos los expedientes y el estado de sus 3 etapas en una sola tabla.
 * Datos: GET /api/stages/secretaria/expedientes.
 */
(function (window) {
    'use strict';

    const ROOT_ID = 'controlEtapasSecretaria';
    let ALL = [];
    let timer = null;

    const STATUS = {
        pendiente:   { label: 'Pendiente',   badge: 'badge-neutral' },
        en_proceso:  { label: 'En proceso',  badge: 'badge-primary' },
        en_revision: { label: 'En revisión', badge: 'badge-warning' },
        observado:   { label: 'Observado',   badge: 'badge-danger' },
        completado:  { label: 'Aprobado',    badge: 'badge-success' },
    };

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
        const tip = `${stage.name || ''} ·Docs ${stage.documents || 0} · Obs ${stage.observations || 0} · ${stage.submitted_at || 'sin presentar'}`;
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
        const code = t.expediente_code || t.cut_code || ('EXP-' + t.id);
        const stages = Array.isArray(row.stages) ? row.stages : [];
        const byOrder = n => stages.find(s => s.order === n) || null;
        const cur = currentStageOf(row);
        const owner = cur && cur.status === 'en_revision' ? 'Jurado'
            : cur && cur.status === 'observado' ? 'Tesista (subsanación)'
                : cur && cur.status === 'completado' ? 'Secretaría' : 'Tesista';

        return `<tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">
                ${esc(code)}<span class="block text-[10px] text-slate-400">${esc(owner)}</span>
            </td>
            <td><span class="font-semibold truncate block max-w-[10rem]" title="${esc(t.author || '')}">${esc(t.author || '—')}</span></td>
            <td class="cell-title"><span class="truncate block max-w-[16rem]" title="${esc(t.title || '')}">${esc(t.title || 'Sin título')}</span></td>
            ${stageCell(byOrder(1))}${stageCell(byOrder(2))}${stageCell(byOrder(3))}
            <td>
                <div class="flex items-center gap-2">
                    <div class="progress w-16"><span style="width:${Number(row.progress_percent || 0)}%"></span></div>
                    <span class="text-[11px] font-bold text-slate-600">${Number(row.progress_percent || 0)}%</span>
                </div>
            </td>
            <td>${deadlineBadge(cur)}</td>
            <td class="col-actions is-wrap">
                <button type="button" class="btn btn-outline btn-sm" onclick="cesVerFlujo('${encodeURIComponent(t.id)}')">
                    <i data-lucide="git-branch" width="14" height="14"></i><span>Ver flujo</span>
                </button>
            </td>
        </tr>`;
    }

    function applyFilters() {
        const tbody = document.getElementById('cesBody');
        if (!tbody) return;
        const term = (document.getElementById('cesSearch')?.value || '').trim().toLowerCase();
        const status = (document.getElementById('cesStatusFilter')?.value || '').trim();
        const list = ALL.filter(r => {
            const t = r.thesis || {};
            const cur = currentStageOf(r);
            const matchesTerm = !term || [t.expediente_code, t.cut_code, t.author, t.title]
                .some(v => String(v || '').toLowerCase().includes(term));
            const matchesStatus = !status || (cur && cur.status === status);
            return matchesTerm && matchesStatus;
        });
        const counter = document.getElementById('cesCount');
        if (counter) counter.textContent = list.length;
        tbody.innerHTML = list.length
            ? list.map(rowHtml).join('')
            : '<tr><td colspan="9" class="text-center text-slate-400 py-6">No hay expedientes con esos filtros.</td></tr>';
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    function renderShell() {
        const root = document.getElementById(ROOT_ID);
        root.innerHTML = `
        <section class="card card-flush">
            <div class="card-header">
                <div class="section-title">
                    <i data-lucide="layout-grid" class="w-4 h-4 text-slate-500"></i>
                    Control por etapa <span class="badge badge-neutral" id="cesCount">0</span>
                </div>
                <div class="row gap-2 row-wrap">
                    <input type="search" id="cesSearch" class="input" style="min-width:14rem"
                           placeholder="Buscar por expediente, tesista o título…" aria-label="Buscar expedientes">
                    <select id="cesStatusFilter" class="select" style="width:auto" aria-label="Filtrar por etapa">
                        <option value="">Todas las etapas</option>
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
                        <th>Expediente / responsable</th><th>Tesista</th><th>Título</th>
                        <th>Etapa 1</th><th>Etapa 2</th><th>Etapa 3</th>
                        <th>Avance</th><th>Plazo</th><th class="col-actions">Acciones</th>
                    </tr></thead>
                    <tbody id="cesBody">
                        <tr><td colspan="9" class="text-center text-slate-400 py-6"><span class="spinner"></span> Cargando…</td></tr>
                    </tbody>
                </table>
            </div>
        </section>`;
        document.getElementById('cesSearch')?.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(applyFilters, 120);
        });
        document.getElementById('cesStatusFilter')?.addEventListener('change', applyFilters);
    }

    window.cesVerFlujo = function (id) {
        const sel = document.getElementById('thesisSelect');
        if (!sel) return;
        sel.value = String(decodeURIComponent(id));
        sel.dispatchEvent(new Event('change'));
        document.getElementById('stageFlowRoot')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.ControlEtapasSecretaria = {
        async load() {
            const root = document.getElementById(ROOT_ID);
            if (!root) return;
            const rows = await api.get('/stages/secretaria/expedientes');
            if (!Array.isArray(rows)) {
                root.innerHTML = '<div class="card card-pad text-center text-slate-500 py-6">No se pudo cargar el control de etapas.</div>';
                return;
            }
            ALL = rows;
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
            applyFilters();
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById(ROOT_ID)) window.ControlEtapasSecretaria.load();
    });
})(window);
