/** Bandeja de tesis observadas o rechazadas para Secretaría. */
(function (window) {
    'use strict';

    const ROOT_ID = 'subsanacionSecretaria';
    let all = [];
    let timer = null;
    let scope = 'subsanacion';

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
        if (scope === 'validacion') {
            return stages.find(stage => normalized(stage.status) === 'EN_REVISION') || null;
        }
        const received = stages.find(stage =>
            normalized(stage.status) === 'PENDIENTE_SECRETARIA' && stage.is_subsanacion
        );
        if (received) return received;
        return stages.find(stage => ['OBSERVADO', 'OBSERVADO_SECRETARIA', 'RECHAZADO']
            .includes(normalized(stage.status)))
            || stages.find(stage => normalized(stage.status) !== 'COMPLETADO')
            || null;
    }

    function caseStatus(row) {
        const thesisStatus = normalized(row.thesis && row.thesis.status);
        const stage = problemStage(row);
        const stageStatus = normalized(stage && stage.status);
        if (scope === 'validacion') return 'EN_REVISION';
        if (stageStatus === 'PENDIENTE_SECRETARIA' && stage && stage.is_subsanacion) {
            return 'PENDIENTE_SECRETARIA';
        }
        return thesisStatus === 'RECHAZADO' || stageStatus === 'RECHAZADO'
            ? 'RECHAZADO'
            : 'OBSERVADO';
    }

    function isSubsanacion(row) {
        const thesisStatus = normalized(row.thesis && row.thesis.status);
        const stages = Array.isArray(row.stages) ? row.stages : [];
        if (scope === 'validacion') {
            return stages.some(stage => normalized(stage.status) === 'EN_REVISION');
        }
        return ['OBSERVADO', 'RECHAZADO'].includes(thesisStatus)
            || stages.some(stage =>
                normalized(stage.status) === 'PENDIENTE_SECRETARIA' && stage.is_subsanacion
            )
            || stages.some(stage => ['OBSERVADO', 'OBSERVADO_SECRETARIA', 'RECHAZADO']
                .includes(normalized(stage.status)));
    }

    function stageAction(row, stage) {
        const thesisId = row.thesis && row.thesis.id;
        const status = normalized(stage && stage.status);
        if (!stage || !stage.id || !thesisId) {
            return `<a class="btn btn-outline btn-sm" href="ver-expediente.php?id=${encodeURIComponent(thesisId || '')}">
                <i data-lucide="eye" width="14" height="14"></i><span>Ver seguimiento</span>
            </a>`;
        }
        if (status === 'OBSERVADO_SECRETARIA') {
            return `<button type="button" class="btn btn-primary btn-sm" data-validate="${stage.id}" data-thesis="${thesisId}"
                title="Habilita la subsanación y notifica al tesista">
                <i data-lucide="send" width="14" height="14"></i><span>Derivar a subsanación</span>
            </button>`;
        }
        if (status === 'PENDIENTE_SECRETARIA' && stage.is_subsanacion) {
            return `<button type="button" class="btn btn-primary btn-sm" data-validate="${stage.id}" data-thesis="${thesisId}"
                title="Autoriza la subsanación y la envía nuevamente al jurado">
                <i data-lucide="user-check" width="14" height="14"></i><span>Habilitar revisión</span>
            </button>`;
        }
        if (status === 'EN_REVISION') {
            return `<button type="button" class="btn btn-outline btn-sm" data-validate="${stage.id}" data-thesis="${thesisId}"
                title="Registra el visto bueno y abre la siguiente etapa">
                <i data-lucide="check-circle" width="14" height="14"></i><span>Dar visto bueno</span>
            </button>`;
        }
        return `<a class="btn btn-outline btn-sm" href="ver-expediente.php?id=${encodeURIComponent(thesisId)}">
            <i data-lucide="eye" width="14" height="14"></i><span>Ver seguimiento</span>
        </a>`;
    }

    async function validateStage(button) {
        const stageId = button.dataset.validate;
        const thesisId = button.dataset.thesis;
        UI.setLoading(button, true, 'Procesando…');
        try {
            const res = await api.post(`/stages/thesis/${thesisId}/stages/${stageId}/secretaria-validate`, {});
            UI.notify(res?.message || 'Etapa actualizada', 'success');
            await load();
        } catch (err) {
            UI.setLoading(button, false);
            UI.notify(err.message || 'No se pudo validar la etapa', 'error');
        }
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
        const statusLabel = status === 'PENDIENTE_SECRETARIA'
            ? 'SUBSANACIÓN RECIBIDA'
            : status;
        const statusClass = status === 'PENDIENTE_SECRETARIA'
            ? 'badge-warning'
            : scope === 'validacion' ? 'badge-warning' : 'badge-danger';
        const observations = (Array.isArray(row.stages) ? row.stages : [])
            .reduce((sum, item) => sum + Number(item.observations || 0), 0);
        const code = thesis.expediente_code || thesis.cut_code || `EXP-${thesis.id}`;
        return `<tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">${esc(code)}</td>
            <td><span class="font-semibold">${esc(authorOf(thesis))}</span></td>
            <td>${esc(stage ? (stage.name || stage.code || '—') : '—')}</td>
            <td><span class="badge ${statusClass}">${esc(statusLabel)}</span></td>
            <td><span class="badge ${observations ? 'badge-warning' : 'badge-neutral'}">${observations}</span></td>
            <td>${deadlineBadge(stage)}</td>
            <td class="col-actions">${stageAction(row, stage)}</td>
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
                thesis.expediente_code, thesis.cut_code, authorOf(thesis)
            ].join(' ').toLowerCase();
            return (!term || haystack.includes(term))
                && (!status || caseStatus(row) === status);
        });

        const count = document.getElementById('subCount');
        if (count) count.textContent = list.length;
        tbody.innerHTML = list.length
            ? list.map(rowHtml).join('')
            : '<tr><td colspan="7" class="text-center text-slate-400 py-8">No hay tesis observadas o rechazadas.</td></tr>';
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
                                placeholder="Buscar expediente o tesista…">
                         <select id="subScope" class="select" style="width:auto">
                             <option value="subsanacion" ${scope === 'subsanacion' ? 'selected' : ''}>Subsanaciones</option>
                             <option value="validacion" ${scope === 'validacion' ? 'selected' : ''}>Vistos buenos pendientes</option>
                         </select>
                         <select id="subStatus" class="select" style="width:auto">
                             <option value="">Todos</option>
                              <option value="OBSERVADO">Observados</option>
                              <option value="RECHAZADO">Rechazados</option>
                              <option value="PENDIENTE_SECRETARIA">Subsanación recibida</option>
                              <option value="EN_REVISION">En revisión</option>
                         </select>
                    </div>
                </div>
                <div class="table-wrap">
                    <table class="table is-compact">
                        <thead><tr>
                            <th>Expediente</th><th>Tesista</th><th>Etapa</th>
                            <th>Estado</th><th>Observaciones</th><th>Plazo</th>
                            <th class="col-actions">Acciones</th>
                        </tr></thead>
                        <tbody id="subBody">
                            <tr><td colspan="7" class="text-center text-slate-400 py-8"><span class="spinner"></span> Cargando…</td></tr>
                        </tbody>
                    </table>
                </div>
            </section>`;

        document.getElementById('subSearch')?.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(applyFilters, 120);
        });
        document.getElementById('subStatus')?.addEventListener('change', applyFilters);
        document.getElementById('subScope')?.addEventListener('change', (event) => {
            scope = event.target.value || 'subsanacion';
            const status = document.getElementById('subStatus');
            if (status) status.value = '';
            applyFilters();
        });
        document.getElementById('subBody')?.addEventListener('click', (event) => {
            const button = event.target.closest('button[data-validate]');
            if (button) validateStage(button);
        });
    }

    async function load() {
        const root = document.getElementById(ROOT_ID);
        if (!root) return;
        renderShell();
        const rows = await api.get('/stages/secretaria/expedientes');
        if (!Array.isArray(rows)) {
            root.innerHTML = '<div class="card card-pad text-center text-slate-500">No se pudo cargar la bandeja de Secretaría.</div>';
            return;
        }
        all = rows.filter(isSubsanacion);
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', load);
})(window);
