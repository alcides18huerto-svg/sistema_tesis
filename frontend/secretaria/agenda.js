/**
 * agenda.js — Agenda de Sustentaciones (Secretaría)
 * ---------------------------------------------------------------------------
 * Vista de gestión de calendario de grados:
 *   - Tabla paginada (máx. 12 filas/vista) de sustentaciones programadas,
 *     ordenadas por fecha (a partir del más próximo).
 *   - Búsqueda en tiempo real y orden ASC/DESC desde `#agendaSearch`.
 *   - Modal de programación (tesista, fecha/hora, modalidad, aula/enlace).
 *   - Modal de acta de sustentación (registrar + cerrar).
 */
'use strict';

const Agenda = {
    all: [],
    filtered: [],
    modalCandidates: [],
    page: 1,
    pageSize: 12,
    actaThesisId: null,
    actaRequest: 0,
    actaCanSubmit: false,
    actaSubmitting: false,
};

function initAgenda() {
    const form = document.getElementById('agendaProgramarForm');
    // Se remueve el listener duplicado: el handler inline en el PHP ya cubre el submit.
    // Solo mantenemos la inicialización de componentes y carga.

    const btnProgramar = document.getElementById('agendaProgramarBtn');
    btnProgramar?.addEventListener('click', openAgendaProgramar);
    document.getElementById('agendaThesis')?.addEventListener('change', updateAgendaThesisDetail);

    const closeBtns = document.querySelectorAll('#agendaProgramarModal .btn-icon, #agendaActaModal .btn-icon');
    closeBtns.forEach(b => b.addEventListener('click', (e) => {
        const modal = b.closest('.agenda-modal');
        if (modal) modal.classList.add('hidden');
    }));

    const search = document.getElementById('agendaSearch');
    search?.addEventListener('input', () => { Agenda.page = 1; renderAgenda(); });
    const sort = document.getElementById('agendaSort');
    sort?.addEventListener('change', () => {
        Agenda.page = 1;
        Agenda.all = Agenda.all.slice().sort(agendaSort);
        renderAgenda();
    });

    document.getElementById('agendaActaResult')?.addEventListener('change', updateActaScoreRequirement);

    // Cargar posible tesis preseleccionada por ?id=en el URL
    const urlParams = new URLSearchParams(window.location.search);
    const preselectedId = urlParams.get('id');
    if (preselectedId) {
        const thesisSel = document.getElementById('agendaThesis');
        if (thesisSel) {
            thesisSel.value = preselectedId;
        }
    }

    loadAgenda();
}

/* ------------------------------------------------------------------ */
/* Carga y renderizado                                                 */
/* ------------------------------------------------------------------ */

async function loadAgenda() {
    const tbody = document.getElementById('agendaList');
    if (tbody) tbody.innerHTML =
        '<tr><td colspan="7" class="text-center text-muted" style="padding:1.5rem"><span class="spinner"></span> Cargando agenda…</td></tr>';

    let theses = [];
    try {
        theses = await (window.services?.theses?.list() || api.get('/theses/')) || [];
    } catch (e) { theses = []; }

    Agenda.all = (Array.isArray(theses) ? theses : [])
        .filter(t => t.defense_date
            || String(t.current_stage || '').toUpperCase() === 'SUSTENTACION'
            || Number(t.stage) >= 5
            || String(t.status || '').toUpperCase() === 'SUSTENTADO')
        .sort(agendaSort);
    Agenda.page = 1;
    renderAgenda();
    renderAgendaPagination();
    updateCount();
}

function agendaSort(a, b) {
    const dir = (document.getElementById('agendaSort')?.value || 'ASC') === 'DESC' ? -1 : 1;
    const ta = new Date(a.defense_date).getTime() || 0;
    const tb = new Date(b.defense_date).getTime() || 0;
    return (ta - tb) * dir;
}

function updateCount() {
    const counter = document.getElementById('agendaCount');
    if (counter) counter.textContent = Agenda.filtered.length;
}

function filterAgenda() {
    const term = (document.getElementById('agendaSearch')?.value || '').trim().toLowerCase();
    Agenda.filtered = Agenda.all.filter(t => {
        const code = String(t.expediente_code || UI.expedientCode(t.id) || '').toLowerCase();
        const haystack = [t.author || '', t.student_code || '', code].join(' ').toLowerCase();
        return haystack.includes(term);
    });
    const total = Agenda.filtered.length;
    const pages = Math.max(1, Math.ceil(total / Agenda.pageSize));
    if (Agenda.page > pages) Agenda.page = pages;
    return pages;
}

function renderAgenda() {
    const tbody = document.getElementById('agendaList');
    if (!tbody) return;
    const pages = filterAgenda();
    const start = (Agenda.page - 1) * Agenda.pageSize;
    const pageItems = Agenda.filtered.slice(start, start + Agenda.pageSize);
    if (!pageItems.length) {
        tbody.innerHTML =
            '<tr><td colspan="7" class="text-center text-muted" style="padding:2rem">No hay sustentaciones programadas.</td></tr>';
        UI.refreshIcons();
        return;
    }
    tbody.innerHTML = pageItems.map(agendaRowHtml).join('');
    updateCount();
    UI.refreshIcons();
}

function agendaRowHtml(t) {
    const isSustentado = t.status === 'SUSTENTADO';
    const badge = isSustentado
        ? '<span class="badge badge-success"><i data-lucide="file-check-2" class="w-3 h-3"></i> Sustentada</span>'
        : (t.defense_date
            ? '<span class="badge badge-primary"><i data-lucide="calendar-clock" class="w-3 h-3"></i> Programada</span>'
            : '<span class="badge badge-neutral">Sin fecha</span>');
    const dateCell = t.defense_date
        ? `<div class="agenda-cell"><p class="agenda-date">${UI.escapeHTML(UI.formatDateTime(t.defense_date))}</p></div>`
        : '<div class="agenda-cell">—</div>';
    return `
    <tr>
        <td class="mono font-semibold">${UI.escapeHTML(t.expediente_code || UI.expedientCode(t.id))}</td>
        <td>${UI.escapeHTML(t.author || 'Tesista pendiente')}</td>
        ${dateCell}
        <td><span class="badge badge-neutral">${UI.escapeHTML(t.defense_modality || 'PRESENCIAL')}</span></td>
        <td class="text-muted truncate" title="${UI.escapeAttr(t.defense_location || '')}">${UI.escapeHTML(t.defense_location || '—')}</td>
        <td>${badge}</td>
        <td class="col-actions">
            <div class="row gap-2 row-wrap">
                <button type="button" class="btn btn-outline btn-sm" onclick="verSustentacion('${encodeURIComponent(t.id)}')">
                    <i data-lucide="file-check" width="13" height="13"></i><span>Acta</span>
                </button>
                <a href="ver-expediente.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="13" height="13"></i><span>Ver</span>
                </a>
            </div>
        </td>
    </tr>`;
}

function renderAgendaPagination() {
    const bar = document.getElementById('agendaPagination');
    if (!bar) return;
    const total = Agenda.filtered.length;
    const pages = Math.max(1, Math.ceil(total / Agenda.pageSize));
    if (pages <= 1) { bar.innerHTML = ''; return; }
    const start = (Agenda.page - 1) * Agenda.pageSize + 1;
    const end = Math.min(Agenda.page * Agenda.pageSize, total);
    const info = `Mostrando ${start}–${end} de ${total} · ${pages} página${pages === 1 ? '' : 's'}`;
    const btns = agendaPageButtons(pages);
    bar.innerHTML = `
    <div class="agenda-pagination">
        <span class="agenda-page-info">${UI.escapeHTML(info)}</span>
        <div class="agenda-pagination-list">
            <button type="button" class="agenda-page-btn" ${Agenda.page === 1 ? 'disabled' : ''} onclick="agendaGoToPage(${Agenda.page - 1})">
                <i data-lucide="chevron-left" width="16" height="16"></i>
            </button>
            ${btns.map(b => typeof b === 'number'
                ? `<button type="button" class="agenda-page-btn ${b === Agenda.page ? 'is-active' : ''}" ${b === Agenda.page ? 'aria-current="page"' : ''} onclick="agendaGoToPage(${b})">${b}</button>`
                : '<span class="agenda-page-ellipsis">…</span>'
            ).join('')}
            <button type="button" class="agenda-page-btn" ${Agenda.page === pages ? 'disabled' : ''} onclick="agendaGoToPage(${Agenda.page + 1})">
                <i data-lucide="chevron-right" width="16" height="16"></i>
            </button>
        </div>
    </div>`;
    UI.refreshIcons();
}

function agendaPageButtons(pages) {
    const out = new Set();
    const cur = Agenda.page;
    [1, 2, pages - 1, pages, cur - 1, cur, cur + 1].forEach(p => { if (p >= 1 && p <= pages) out.add(p); });
    const sorted = Array.from(out).sort((a, b) => a - b);
    const arr = [];
    sorted.forEach((p, i) => {
        if (i > 0 && p - sorted[i - 1] > 1) arr.push('...');
        arr.push(p);
    });
    return arr;
}

window.agendaGoToPage = function (n) { Agenda.page = Math.max(1, Math.floor(Number(n)) || 1); renderAgenda(); };
window.verSustentacion = verSustentacion;
window.registrarActa = registrarActa;
window.closeAgendaProgramar = closeAgendaProgramar;
window.openAgendaProgramar = openAgendaProgramar;
window.closeAgendaActa = closeAgendaActa;

/* ------------------------------------------------------------------ */
/* Programar sustentación                                              */
/* ------------------------------------------------------------------ */

async function programarSustentacion(event) {
    event.preventDefault();
    const form = document.getElementById('agendaProgramarForm');
    const thesisId = (document.getElementById('agendaThesis')?.value || '').trim();
    const date = (document.getElementById('agendaDate')?.value || '').trim();
    const modality = document.getElementById('agendaModality')?.value || 'PRESENCIAL';
    const location = (document.getElementById('agendaLocation')?.value || '').trim();
    const warn = document.getElementById('agendaWarn');

    if (warn) warn.textContent = '';
    if (!thesisId || !date) {
        warn && (warn.textContent = 'Completa expediente y fecha/hora.');
        UI.notify('Complete expediente y fecha/hora de sustentación', 'error');
        return;
    }

    const defenseDate = date.replace('T', ' ');
    const res = await api.post(`/theses/${encodeURIComponent(thesisId)}/schedule-defense`, {
        defense_date: defenseDate,
        modality,
        location
    });
    if (res && res.error) {
        if (warn) warn.textContent = res.error;
        UI.notify(res.error, 'error');
        return;
    }
    UI.notify(res.message || 'Sustentación programada exitosamente', 'success');
    form.reset();
    closeAgendaProgramar();
    loadAgenda();
}

function defenseInputValue(value) {
    if (!value) return '';
    return String(value).replace(' ', 'T').slice(0, 16);
}

function isAgendaCandidate(t) {
    const status = String(t.status || '').toUpperCase();
    const currentStage = String(t.current_stage || '').toUpperCase();
    return status !== 'SUSTENTADO'
        && (currentStage === 'SUSTENTACION' || Number(t.stage) >= 5);
}

function isAgendaProgrammable(t) {
    const status = String(t.status || '').toUpperCase();
    const currentStage = String(t.current_stage || '').toUpperCase();
    return status === 'APROBADO'
        || currentStage === 'SUSTENTACION'
        || Number(t.stage) >= 5;
}

function agendaCandidateStatus(t) {
    if (t.defense_date) return 'Programada';
    if (isAgendaProgrammable(t)) return 'Lista para programar';
    if (String(t.stage_status || '').toUpperCase() === 'PENDIENTE_SECRETARIA') {
        return 'Pendiente de autorización';
    }
    return 'Solicitud aún no enviada';
}

function renderAgendaThesisOptions() {
    const thesisSel = document.getElementById('agendaThesis');
    if (!thesisSel) return;
    const previous = thesisSel.value;
    const rows = Agenda.modalCandidates;
    thesisSel.innerHTML = '<option value="">— Seleccione expediente —</option>' + (
        rows.map(t => `<option value="${t.id}">
            ${UI.escapeHTML(t.expediente_code || UI.expedientCode(t.id))}
            · ${UI.escapeHTML(t.author || 'Tesista')}
            · ${UI.escapeHTML(agendaCandidateStatus(t))}
        </option>`).join('')
        || '<option value="">No hay coincidencias</option>'
    );
    if (rows.some(t => String(t.id) === String(previous))) thesisSel.value = previous;
    updateAgendaThesisDetail();
}

function updateAgendaThesisDetail() {
    const thesisId = document.getElementById('agendaThesis')?.value || '';
    const detail = document.getElementById('agendaThesisDetail');
    const submit = document.getElementById('agendaProgramarSubmit');
    const thesis = Agenda.modalCandidates.find(t => String(t.id) === String(thesisId));
    if (!detail || !submit) return;
    if (!thesis) {
        detail.classList.add('hidden');
        detail.innerHTML = '';
        submit.disabled = true;
        return;
    }
    const programmable = isAgendaProgrammable(thesis);
    detail.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <p><strong>Expediente:</strong> ${UI.escapeHTML(thesis.expediente_code || UI.expedientCode(thesis.id))}</p>
            <p><strong>Tesista:</strong> ${UI.escapeHTML(thesis.author || '—')}</p>
            <p><strong>Estado:</strong> ${UI.escapeHTML(agendaCandidateStatus(thesis))}</p>
            <p><strong>Etapa:</strong> ${UI.escapeHTML(thesis.stage_status || '—')}</p>
        </div>
        ${!programmable ? '<p class="mt-2 text-xs font-semibold text-amber-700">El tesista debe enviar primero la solicitud de Sustentación.</p>' : ''}`;
    detail.classList.remove('hidden');
    submit.disabled = !programmable;
}

function openAgendaProgramar(selectedId = null) {
    const modal = document.getElementById('agendaProgramarModal');
    const thesisSel = document.getElementById('agendaThesis');
    if (!modal || !thesisSel) return;

    Agenda.modalCandidates = Agenda.all.filter(isAgendaCandidate);
    renderAgendaThesisOptions();

    const preselectedId = selectedId || new URLSearchParams(window.location.search).get('id');
    const selected = Agenda.modalCandidates.find(t => String(t.id) === String(preselectedId));
    if (selected) {
        thesisSel.value = selected.id;
        const dateInput = document.getElementById('agendaDate');
        const modalityInput = document.getElementById('agendaModality');
        const locationInput = document.getElementById('agendaLocation');
        if (dateInput) dateInput.value = defenseInputValue(selected.defense_date);
        if (modalityInput) modalityInput.value = selected.defense_modality || 'PRESENCIAL';
        if (locationInput) {
            locationInput.value = selected.defense_location
                || 'Auditorio de Posgrado - Facultad de Psicología';
        }
    }
    updateAgendaThesisDetail();
    modal.classList.remove('hidden');
}

function closeAgendaProgramar() {
    document.getElementById('agendaProgramarModal')?.classList.add('hidden');
}

/* ------------------------------------------------------------------ */
/* Acta final                                                          */
/* ------------------------------------------------------------------ */

function canRegisterAgendaActa(thesis, summary) {
    if (!thesis || thesis.status !== 'APROBADO' || thesis.defense_act_signed) return false;
    if (!summary || summary.total !== 3 || summary.aprobados !== 3) return false;
    const active = (Array.isArray(thesis.juries) ? thesis.juries : []).filter(j => j.is_active === true);
    const roles = new Set(['PRESIDENTE', 'SECRETARIO', 'VOCAL']);
    return active.length === 3
        && new Set(active.map(j => String(j.teacher_id))).size === 3
        && new Set(active.map(j => j.effective_role || j.role)).size === 3
        && active.every(j => Number(j.teacher_id) > 0
            && roles.has(j.effective_role || j.role)
            && j.evaluation_status === 'APROBADO');
}

function setAgendaActaEditable(editable) {
    updateActaScoreRequirement();
    const result = document.getElementById('agendaActaResult');
    const score = document.getElementById('agendaActaScore');
    const submit = document.getElementById('agendaActaSubmit');
    if (result) result.disabled = !editable;
    if (score) score.disabled = !editable || !result?.value;
    if (submit) submit.disabled = !editable;
}

async function verSustentacion(id) {
    if (Agenda.actaSubmitting) {
        UI.notify('Espere a que termine el registro del acta.', 'info');
        return;
    }
    let thes = Agenda.all.find(t => String(t.id) === String(id));
    if (!thes) { UI.notify('Expediente no encontrado en la agenda', 'error'); return; }
    const body = document.getElementById('agendaActaBody');
    const footer = document.getElementById('agendaActaFooter');
    const modal = document.getElementById('agendaActaModal');
    if (!body || !footer || !modal) return;
    const requestId = ++Agenda.actaRequest;
    Agenda.actaThesisId = String(id);
    Agenda.actaCanSubmit = false;
    footer.innerHTML = `
        <p id="agendaActaStatus" class="text-xs text-slate-600" role="status" aria-live="polite">Verificando los dictámenes de Sustentación…</p>
        <button type="button" id="agendaActaSubmit" class="btn btn-primary" disabled
                onclick="registrarActa('${encodeURIComponent(id)}')">
            <i data-lucide="file-signature" width="15" height="15"></i><span>Registrar acta de sustentación</span>
        </button>`;
    setAgendaActaEditable(false);
    modal.setAttribute('aria-busy', 'true');
    modal.classList.remove('hidden');

    const renderDetail = () => {
        const resultField = document.getElementById('agendaActaResult');
        const scoreField = document.getElementById('agendaActaScore');
        if (resultField) resultField.value = thes.defense_result || '';
        if (scoreField) scoreField.value = thes.defense_score ?? '';

        body.innerHTML = `
            <div class="agenda-acta">
                <p><strong>Expediente:</strong> ${UI.escapeHTML(thes.expediente_code || UI.expedientCode(thes.id))}</p>
                <p><strong>Tesista:</strong> ${UI.escapeHTML(thes.author || '—')}</p>
                <p><strong>Fecha / hora:</strong> ${UI.escapeHTML(thes.defense_date || 'sin programar')}</p>
                <p><strong>Modalidad:</strong> ${UI.escapeHTML(thes.defense_modality || '—')}</p>
                <p><strong>Aula o enlace:</strong> ${UI.escapeHTML(thes.defense_location || '—')}</p>
                <p><strong>Estado:</strong>
                    <span class="badge ${thes.defense_act_signed ? 'badge-success' : 'badge-neutral'}">
                        ${thes.defense_act_signed ? 'Acta registrada' : 'Sin acta'}
                    </span>
                </p>
            </div>`;
    };
    renderDetail();
    UI.refreshIcons();
    try {
        // Consultar la fase explícita: APROBADO en Proyecto o Borrador no
        // habilita el acta. El backend sigue siendo la autoridad al guardar.
        const [detail, summary] = await Promise.all([
            api.get(`/theses/${encodeURIComponent(id)}?stage=SUSTENTACION`),
            api.get(`/evaluations/summary/${encodeURIComponent(id)}?stage=SUSTENTACION`),
        ]);
        if (requestId !== Agenda.actaRequest) return;
        if (!detail || detail.error || !summary || summary.error
                || String(detail.id) !== String(id)
                || !Array.isArray(detail.juries)
                || !Number.isInteger(summary.total) || !Number.isInteger(summary.aprobados)) {
            throw new Error('No se pudieron verificar los dictámenes.');
        }
        thes = detail;
        renderDetail();
        const juryFinished = canRegisterAgendaActa(detail, summary);
        Agenda.actaCanSubmit = juryFinished;
        document.getElementById('agendaActaStatus').textContent =
            detail.status === 'SUSTENTADO' || detail.defense_act_signed
                ? 'Acta registrada. Consulta de solo lectura.'
                : juryFinished
                    ? 'Los tres jurados aprobaron Sustentación. Puede registrar el acta.'
                    : 'El acta se habilitará cuando el expediente esté aprobado y los tres jurados activos aprueben Sustentación.';
        setAgendaActaEditable(juryFinished);
    } catch (_err) {
        if (requestId !== Agenda.actaRequest) return;
        Agenda.actaCanSubmit = false;
        document.getElementById('agendaActaStatus').textContent =
            'No se pudieron verificar los dictámenes. Cierre y vuelva a abrir el acta para reintentar.';
        setAgendaActaEditable(false);
    } finally {
        if (requestId === Agenda.actaRequest) modal.setAttribute('aria-busy', 'false');
    }
}

async function registrarActa(id) {
    if (Agenda.actaSubmitting) return;
    if (Agenda.actaThesisId !== String(id) || !Agenda.actaCanSubmit) {
        UI.notify('Verifique primero las tres aprobaciones de Sustentación desde el modal del acta.', 'error');
        return;
    }
    const result = document.getElementById('agendaActaResult')?.value;
    const scoreInput = document.getElementById('agendaActaScore');
    const score = scoreInput?.value;
    if (!result) {
        UI.notify('Seleccione el resultado de la sustentación.', 'error');
        return;
    }
    if (result !== 'DESAPROBADO' && (score === '' || score === undefined)) {
        UI.notify('Registre la nota para un resultado aprobatorio.', 'error');
        return;
    }
    Agenda.actaSubmitting = true;
    setAgendaActaEditable(false);
    try {
        const res = await api.post(`/theses/${encodeURIComponent(id)}/defense-act`, {
            result,
            score: score === '' || score === undefined ? null : Number(score),
        });
        if (!res || res.error) throw new Error(res?.error || 'No se pudo registrar el acta.');
        UI.notify(res.message || 'Acta de sustentación registrada', 'success');
        if (Agenda.actaThesisId === String(id)) closeAgendaActa();
        await loadAgenda();
    } catch (err) {
        UI.notify(err.message || 'No se pudo registrar el acta.', 'error');
    } finally {
        Agenda.actaSubmitting = false;
        if (Agenda.actaThesisId === String(id)) setAgendaActaEditable(Agenda.actaCanSubmit);
    }
}

function updateActaScoreRequirement() {
    const result = document.getElementById('agendaActaResult')?.value;
    const score = document.getElementById('agendaActaScore');
    const field = document.getElementById('agendaActaScoreField');
    if (!score || !field) return;
    const required = result !== 'DESAPROBADO';
    score.required = required;
    score.disabled = result === '';
    field.classList.toggle('opacity-50', result === '');
    const label = field.querySelector('label');
    if (label) label.textContent = required ? 'Nota (0–20) *' : 'Nota (opcional, 0–20)';
}

function closeAgendaActa() {
    ++Agenda.actaRequest;
    Agenda.actaThesisId = null;
    Agenda.actaCanSubmit = false;
    setAgendaActaEditable(false);
    document.getElementById('agendaActaModal')?.classList.add('hidden');
    document.getElementById('agendaActaModal')?.setAttribute('aria-busy', 'false');
}
