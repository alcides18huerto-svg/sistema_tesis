/** Bandeja de tesis observadas o rechazadas para Secretaría. */
(function (window) {
    'use strict';

    const ROOT_ID = 'subsanacionSecretaria';
    let all = [];
    let timer = null;

    function esc(value) {
        return window.UI && typeof UI.escapeHTML === 'function'
            ? UI.escapeHTML(value ?? '')
            : String(value ?? '').replace(/[&<>"']/g, char => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
            }[char]));
    }

    function normalized(value) {
        return String(value || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    }

    function problemStage(row) {
        const stages = Array.isArray(row.stages) ? row.stages : [];
        return stages.find(stage => ['OBSERVADO', 'RECHAZADO'].includes(normalized(stage.status)))
            || row.current_stage
            || stages.find(stage => normalized(stage.status) !== 'COMPLETADO')
            || null;
    }

    function caseStatus(row) {
        const thesisStatus = normalized(row.thesis && row.thesis.status);
        const stage = problemStage(row);
        const stageStatus = normalized(stage && stage.status);
        return thesisStatus === 'RECHAZADO' || stageStatus === 'RECHAZADO'
            ? 'RECHAZADO'
            : 'OBSERVADO';
    }

    function isSubsanacion(row) {
        const thesisStatus = normalized(row.thesis && row.thesis.status);
        const stages = Array.isArray(row.stages) ? row.stages : [];
        return ['OBSERVADO', 'RECHAZADO'].includes(thesisStatus)
            || stages.some(stage => ['OBSERVADO', 'RECHAZADO'].includes(normalized(stage.status)));
    }

    function authorOf(thesis) {
        if (thesis.author) return thesis.author;
        const members = Array.isArray(thesis.members) ? thesis.members : [];
        return members.map(member => member.name || member.full_name || '').filter(Boolean).join(' / ') || '—';
    }

    function deadlineBadge(stage) {
        const deadline = stage && stage.deadline;
        if (!deadline || !deadline.label) return '<span class="text-slate-400">—</span>';
        const danger = deadline.color === 'VENCIDO' || deadline.state === 'VENCIDO';
        return `<span class="badge ${danger ? 'badge-danger' : 'badge-warning'}">${esc(deadline.label)}</span>`;
    }

    function rowHtml(row) {
        const thesis = row.thesis || {};
        const stage = problemStage(row);
        const status = caseStatus(row);
        const observations = (Array.isArray(row.stages) ? row.stages : [])
            .reduce((sum, item) => sum + Number(item.observations || 0), 0);
        const code = thesis.expediente_code || thesis.cut_code || `EXP-${thesis.id}`;
        return `<tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">${esc(code)}</td>
            <td><span class="font-semibold">${esc(authorOf(thesis))}</span></td>
            <td class="cell-title">
                <span class="truncate block max-w-[20rem]" title="${esc(thesis.title || '')}">
                    ${esc(thesis.title || 'Sin título')}
                </span>
            </td>
            <td>${esc(stage ? (stage.name || stage.code || '—') : '—')}</td>
            <td><span class="badge badge-danger">${esc(status)}</span></td>
            <td><span class="badge ${observations ? 'badge-warning' : 'badge-neutral'}">${observations}</span></td>
            <td>${deadlineBadge(stage)}</td>
            <td class="col-actions">
                <a class="btn btn-outline btn-sm" href="ver-expediente.php?id=${encodeURIComponent(thesis.id)}">
                    <i data-lucide="eye" width="14" height="14"></i><span>Ver seguimiento</span>
                </a>
            </td>
        </tr>`;
    }

    function applyFilters() {
        const tbody = document.getElementById('subBody');
        if (!tbody) return;
        const term = (document.getElementById('subSearch')?.value || '').trim().toLowerCase();
        const status = document.getElementById('subStatus')?.value || '';
        const list = all.filter(row => {
            const thesis = row.thesis || {};
            const haystack = [
                thesis.expediente_code, thesis.cut_code, thesis.title, authorOf(thesis)
            ].join(' ').toLowerCase();
            return (!term || haystack.includes(term))
                && (!status || caseStatus(row) === status);
        });

        const count = document.getElementById('subCount');
        if (count) count.textContent = list.length;
        tbody.innerHTML = list.length
            ? list.map(rowHtml).join('')
            : '<tr><td colspan="8" class="text-center text-slate-400 py-8">No hay tesis observadas o rechazadas.</td></tr>';
        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    function renderShell() {
        const root = document.getElementById(ROOT_ID);
        root.innerHTML = `
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="file-warning" class="w-4 h-4 text-amber-600"></i>
                        Casos pendientes de subsanación
                        <span class="badge badge-warning" id="subCount">0</span>
                    </div>
                    <div class="row gap-2 row-wrap">
                        <input type="search" id="subSearch" class="input" style="min-width:14rem"
                               placeholder="Buscar expediente, tesista o título…">
                        <select id="subStatus" class="select" style="width:auto">
                            <option value="">Observados y rechazados</option>
                            <option value="OBSERVADO">Observados</option>
                            <option value="RECHAZADO">Rechazados</option>
                        </select>
                    </div>
                </div>
                <div class="table-wrap">
                    <table class="table is-compact">
                        <thead><tr>
                            <th>Expediente</th><th>Tesista</th><th>Título</th><th>Etapa</th>
                            <th>Estado</th><th>Observaciones</th><th>Plazo</th>
                            <th class="col-actions">Acciones</th>
                        </tr></thead>
                        <tbody id="subBody">
                            <tr><td colspan="8" class="text-center text-slate-400 py-8"><span class="spinner"></span> Cargando…</td></tr>
                        </tbody>
                    </table>
                </div>
            </section>`;

        document.getElementById('subSearch')?.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(applyFilters, 120);
        });
        document.getElementById('subStatus')?.addEventListener('change', applyFilters);
    }

    async function load() {
        const root = document.getElementById(ROOT_ID);
        if (!root) return;
        renderShell();
        const rows = await api.get('/stages/secretaria/expedientes');
        if (!Array.isArray(rows)) {
            root.innerHTML = '<div class="card card-pad text-center text-slate-500">No se pudo cargar la bandeja de subsanación.</div>';
            return;
        }
        all = rows.filter(isSubsanacion);
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', load);
})(window);
