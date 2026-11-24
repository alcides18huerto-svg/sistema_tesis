/**
 * Módulo de Administración — Usuarios, docentes y auditoría.
 * --------------------------------------------------------------------
 * Cada vista se detecta por la presencia de su elemento raíz. La presentación
 * delega en UI (js/ui.js) y las notificaciones usan toasts en lugar de alert().
 *
 * Depende de: js/api.js, js/ui.js, js/auth.js.
 */
'use strict';

/** Caché de usuarios para el buscador y el filtro por rol. */
let usersCache = [];
let usersFiltered = [];
let usersPage = 1;

/** Caché de logs para el filtrado por rango de fechas. */
let auditLogsCache = [];
let auditFiltered = [];
let auditPage = 1;

/** Caché y página actual del calendario de feriados. */
let holidaysCache = [];
let holidaysPage = 1;

/** Página actual de la supervisión global. */
let supervisionPage = 1;

/** Plantilla de opciones de docente (evita reconsultar la API). */
let teacherOptionsHtml = '';

/** Categoría docente por user_id: { [user_id]: { category, category_label } }. */
let teacherCategoriesCache = {};

/** Etiquetas de las categorías docentes de la terna. */
const TEACHER_CATEGORY_LABELS = {
    PRINCIPAL: 'Principal (siempre revisa)',
    AUXILIAR: 'Auxiliar (al azar)',
    AUDITOR: 'Auditor (al azar)'
};
const CATEGORY_BADGE = { PRINCIPAL: 'badge-primary', AUXILIAR: 'badge-success', AUDITOR: 'badge-warning' };

document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Dashboard
    if (document.getElementById('totalUsersCount') || document.getElementById('recentAuditLogs')) {
        loadOverview();
    }

    // Usuarios
    if (document.getElementById('usuariosTbody')) initUsersView();

    // Docentes
    if (document.getElementById('juradosGrid')) loadTeachers();

    // Auditoría
    if (document.getElementById('auditList')) initAuditView();

    // Feriados / días no laborables
    if (document.getElementById('holidaysTbody')) initFeriadosView();

    // Supervisión global de expedientes
    if (document.getElementById('supervisionTbody')) initSupervisionView();

    setupUserModal();
});

/* ===================================================================== */
/* Dashboard                                                             */
/* ===================================================================== */

async function loadOverview() {
    const data = await (window.services?.reports?.overview() || api.get('/reports/overview'));

    if (data && !data.error && !data.isOffline) {
        setText('totalUsersCount', String((data.total_students || 0) + (data.total_teachers || 0)));
        setText('totalThesesCount', String(data.total_theses || 0));
    } else {
        setText('totalUsersCount', '—');
        setText('totalThesesCount', '—');
    }

    const tbody = document.getElementById('recentAuditLogs');
    if (tbody) renderRecentLogs(tbody);
}

async function renderRecentLogs(tbody) {
    const logs = await (window.services?.reports?.auditLogs() || api.get('/reports/audit-logs'));

    if (!Array.isArray(logs)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los registros.', 'danger', 3);
        return;
    }

    if (!logs.length) {
        tbody.innerHTML = rowMessage('Sin registros recientes.', 'muted', 3);
        return;
    }

    tbody.innerHTML = logs.slice(0, 5).map(log => {
        const action = String(log.action || '');
        const shortAction = action.length > 36 ? action.slice(0, 36) + '…' : action;
        return `
        <tr>
            <td class="text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(UI.formatDateTime(log.timestamp))}
            </td>
            <td style="max-width:28rem;overflow:hidden">
                <span class="badge ${actionTone(log.action)}" title="${UI.escapeAttr(action)}">${UI.escapeHTML(shortAction)}</span>
                <span style="margin-left:.4rem;color:var(--c-slate-700)">
                    ${UI.escapeHTML(log.user || 'Sistema')}
                </span>
                <span class="text-muted" style="font-size:.75rem">
                    · ${UI.escapeHTML(log.entity_type || '')} #${UI.escapeHTML(log.entity_id || '')}
                </span>
            </td>
            <td class="col-actions mono text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(log.ip_address || 'Local')}
            </td>
        </tr>`;
    }).join('');
}

/* ===================================================================== */
/* Usuarios                                                              */
/* ===================================================================== */

function initUsersView() {
    loadUsers();

    const search = document.getElementById('userSearch');
    const roleFilter = document.getElementById('roleFilter');
    // Cualquier cambio de filtro vuelve a la primera página.
    if (search) search.addEventListener('input', () => { usersPage = 1; filterUsers(); });
    if (roleFilter) roleFilter.addEventListener('change', () => { usersPage = 1; filterUsers(); });

    document.getElementById('addUserBtn')?.addEventListener('click', () => openUserModal());
}

async function loadUsers() {
    const tbody = document.getElementById('usuariosTbody');
    if (!tbody) return;

    const [users, teachers] = await Promise.all([
        (window.services?.users?.list() || api.get('/users/')),
        (window.services?.users?.teachers() || api.get('/users/teachers'))
    ]);

    // Índice de categorías docentes para no perderla al editar un usuario.
    teacherCategoriesCache = {};
    if (Array.isArray(teachers)) {
        teachers.forEach(t => {
            if (t.user_id) {
                teacherCategoriesCache[t.user_id] = {
                    category: t.category || 'AUXILIAR',
                    category_label: t.category_label || ''
                };
            }
        });
    }

    if (!Array.isArray(users)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los usuarios.', 'danger', 6);
        UI.notify('No se pudieron cargar los usuarios.', 'error');
        return;
    }

    usersCache = users;
    usersPage = 1;
    filterUsers();
}

function filterUsers() {
    const term = (document.getElementById('userSearch')?.value || '').trim().toLowerCase();
    const role = document.getElementById('roleFilter')?.value || '';

    usersFiltered = usersCache.filter(user => {
        const haystack = `${user.first_name} ${user.last_name} ${user.email}`.toLowerCase();
        return haystack.includes(term) && (!role || user.role === role);
    });

    renderUsers(usersFiltered);
}

function renderUsers(users) {
    const tbody = document.getElementById('usuariosTbody');
    const counter = document.getElementById('usersCount');
    if (!tbody) return;

    if (counter) counter.textContent = users.length;

    if (!users.length) {
        tbody.innerHTML = rowMessage(
            usersCache.length
                ? 'Ningún usuario coincide con los filtros aplicados.'
                : 'No hay usuarios registrados.',
            'muted', 6
        );
        setText('usersPageInfo', '');
        renderPagination(document.getElementById('usersPagination'), 1, 1, () => {});
        return;
    }

    // Paginación en cliente: la tarjeta conserva una altura fija.
    const pageData = paginateList(users, usersPage, 10);
    usersPage = pageData.page;

    tbody.innerHTML = pageData.items.map(u => `
        <tr>
            <td class="mono text-muted" style="font-size:.75rem">${UI.escapeHTML(u.id)}</td>
            <td>
                <div class="row gap-2">
                    <div class="avatar avatar-primary">
                        ${UI.escapeHTML(UI.initials(`${u.first_name} ${u.last_name}`))}
                    </div>
                    <span class="font-semibold" style="color:var(--c-slate-900)">
                        ${UI.escapeHTML(u.first_name)} ${UI.escapeHTML(u.last_name)}
                    </span>
                </div>
            </td>
            <td class="text-muted">${UI.escapeHTML(u.email)}</td>
            <td><span class="badge ${roleTone(u.role)}">${UI.escapeHTML(u.role)}</span></td>
            <td>
                <span class="badge ${statusTone(u)}">
                    <span class="status-dot"></span> ${statusLabel(u)}
                </span>
            </td>
            <td class="col-actions">
                <span class="row-actions">
                    <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-user-id="${u.id}">
                        <i data-lucide="pencil" width="13" height="13"></i><span>Editar</span>
                    </button>
                    ${needsReactivation(u) ? `
                    <button type="button" class="btn btn-outline btn-sm" data-action="unlock" data-user-id="${u.id}"
                            style="color:var(--c-green-700,#15803d);border-color:var(--c-green-200,#bbf7d0)"
                            title="${u.suspended ? 'Reactivar cuenta suspendida' : (u.locked ? 'Quitar bloqueo temporal' : 'Reactivar cuenta')}">
                        <i data-lucide="user-check" width="13" height="13"></i>
                        <span>${u.suspended ? 'Reactivar' : (u.locked ? 'Desbloquear' : 'Habilitar')}</span>
                    </button>` : ''}
                    ${u.is_active && !u.locked && !u.suspended ? `
                    <button type="button" class="btn btn-outline btn-sm" data-action="deactivate" data-user-id="${u.id}"
                            style="color:var(--c-red-600);border-color:var(--c-red-200)">
                        <i data-lucide="user-x" width="13" height="13"></i><span>Desactivar</span>
                    </button>` : ''}
                </span>
            </td>
        </tr>`).join('');

    UI.refreshIcons();

    // Delegación de eventos: evita onclick inline con ids en el HTML generado.
    tbody.querySelectorAll('[data-action]').forEach((button) => {
        const id = Number(button.dataset.userId);
        if (button.dataset.action === 'edit') {
            button.addEventListener('click', () => editUser(id));
        } else if (button.dataset.action === 'unlock') {
            button.addEventListener('click', () => unlockUser(id));
        } else {
            button.addEventListener('click', () => deactivateUser(id));
        }
    });

    setText('usersPageInfo', `Mostrando ${pageData.from}–${pageData.to} de ${pageData.total} usuarios`);
    renderPagination(document.getElementById('usersPagination'), pageData.page, pageData.totalPages, (page) => {
        usersPage = page;
        renderUsers(usersFiltered);
    });
}

/** La cuenta necesita que el administrador la reactive/desbloquee. */
function needsReactivation(user) {
    return Boolean(user.suspended || user.locked || !user.is_active);
}

/** Texto del estado de la cuenta (Activo / Bloqueado / Suspendido / Inactivo). */
function statusLabel(user) {
    if (user.suspended) return 'Suspendido';
    if (user.locked) return `Bloqueado (${UI.escapeHTML(fmtRestante(user.retry_after))})`;
    if (!user.is_active) return 'Inactivo';
    return 'Activo';
}

/** Color del badge según el estado de la cuenta. */
function statusTone(user) {
    if (user.suspended) return 'badge-danger';
    if (user.locked) return 'badge-warning';
    if (!user.is_active) return 'badge-neutral';
    return 'badge-success';
}

/** Duración legible de segundos restantes (para el bloqueo). */
function fmtRestante(seg) {
    const total = Math.max(1, Number(seg) || 1);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h} h${m > 0 ? ` ${m} min` : ''}`;
    if (m > 0) return `${m} min${s > 0 ? ` ${s} s` : ''}`;
    return `${s} s`;
}

/** Reactivación / desbloqueo manual de una cuenta por parte del admin. */
async function unlockUser(id) {
    const user = usersCache.find(item => item.id === id);
    if (!user) return;

    const label = user.suspended
        ? `¿Reactivar la cuenta suspendida de ${user.first_name} ${user.last_name}?`
        : `¿Desbloquear la cuenta de ${user.first_name} ${user.last_name}?`;
    if (!window.confirm(label)) return;

    const result = await (window.services?.users?.unlock(id) || api.post(`/users/${id}/unlock`));

    if (result && result.error) {
        UI.notify(`No se pudo desbloquear el usuario: ${result.error}`, 'error');
        return;
    }

    UI.notify(result?.message || 'Cuenta desbloqueada correctamente.', 'success');
    loadUsers();
}

/* ===================================================================== */
/* Modal de usuarios                                                     */
/* ===================================================================== */

function setupUserModal() {
    const modal = document.getElementById('userModal');
    const form = document.getElementById('userForm');
    if (!modal || !form) return;

    document.getElementById('userModalClose')?.addEventListener('click', closeUserModal);
    document.getElementById('userModalCancel')?.addEventListener('click', closeUserModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeUserModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeUserModal();
    });

    document.getElementById('uf_role_id')?.addEventListener('change', toggleRoleFields);
    form.addEventListener('submit', submitUserForm);
}

function openUserModal(user) {
    const modal = document.getElementById('userModal');
    if (!modal) return;

    setText('userModalTitle', user ? 'Editar usuario' : 'Nuevo usuario');

    const errorEl = document.getElementById('uf_error');
    if (errorEl) errorEl.classList.add('hidden');

    setValue('uf_id', user ? user.id : '');
    setValue('uf_first_name', user ? user.first_name : '');
    setValue('uf_last_name', user ? user.last_name : '');
    setValue('uf_email', user ? user.email : '');
    setValue('uf_role_id', user ? String(user.role_id || 4) : '4');

    const password = document.getElementById('uf_password');
    if (password) {
        password.value = '';
        password.required = !user;
    }
    setText('uf_password_hint', user ? '(dejar vacío para no cambiar)' : '*');

    ['uf_student_code', 'uf_school', 'uf_faculty',
     'uf_teacher_code', 'uf_department', 'uf_academic_degree'].forEach(id => setValue(id, ''));

    // Categoría docente: desde /users/teachers (la lista de usuarios no la incluye).
    const teacher = user && teacherCategoriesCache[user.id];
    setValue('uf_category', teacher ? (teacher.category || 'AUXILIAR') : 'AUXILIAR');

    toggleRoleFields();

    // El contenedor es fijo a viewport y usa flex (nunca block).
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('overflow-hidden');
    UI.refreshIcons();

    // El foco entra en el modal (accesibilidad básica).
    UI.focusFirst(modal);
}

function closeUserModal() {
    const modal = document.getElementById('userModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('overflow-hidden');
}

/** Muestra u oculta los campos de perfil según el rol seleccionado. */
function toggleRoleFields() {
    const roleId = document.getElementById('uf_role_id')?.value;
    const isStudent = roleId === '4';
    const isTeacher = roleId === '3';

    document.getElementById('uf_student_fields')?.classList.toggle('hidden', !isStudent);
    document.getElementById('uf_teacher_fields')?.classList.toggle('hidden', !isTeacher);

    const studentCode = document.getElementById('uf_student_code');
    if (studentCode) studentCode.required = isStudent;
}

async function submitUserForm(event) {
    event.preventDefault();

    const errorEl = document.getElementById('uf_error');
    const submitBtn = document.getElementById('userFormSubmit');
    const id = document.getElementById('uf_id')?.value;

    const roleId = parseInt(document.getElementById('uf_role_id')?.value, 10);

    const payload = {
        first_name: document.getElementById('uf_first_name')?.value.trim(),
        last_name: document.getElementById('uf_last_name')?.value.trim(),
        email: document.getElementById('uf_email')?.value.trim(),
        role_id: roleId
    };

    const password = document.getElementById('uf_password')?.value;
    if (password) payload.password = password;

    const showError = (message) => {
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
        }
    };

    if (roleId === 4) {
        payload.student_code = document.getElementById('uf_student_code')?.value.trim();
        payload.school = document.getElementById('uf_school')?.value.trim();
        payload.faculty = document.getElementById('uf_faculty')?.value.trim();
        if (!payload.student_code) {
            showError('El código de estudiante es obligatorio.');
            return;
        }
    } else if (roleId === 3) {
        payload.teacher_code = document.getElementById('uf_teacher_code')?.value.trim();
        payload.department = document.getElementById('uf_department')?.value.trim();
        payload.academic_degree = document.getElementById('uf_academic_degree')?.value.trim();
        payload.category = document.getElementById('uf_category')?.value || 'AUXILIAR';
    }

    UI.setLoading(submitBtn, true, 'Guardando…');

    const result = id
        ? await (window.services?.users?.update(id, payload) || api.put(`/users/${id}`, payload))
        : await (window.services?.users?.create(payload) || api.post('/users/', payload));

    UI.setLoading(submitBtn, false);

    if (result && result.error) {
        showError(result.error);
        return;
    }

    closeUserModal();
    UI.notify(id ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.', 'success');
    loadUsers();
}

function editUser(id) {
    const user = usersCache.find(item => item.id === id);
    if (user) openUserModal(user);
}

async function deactivateUser(id) {
    const user = usersCache.find(item => item.id === id);
    if (!user) return;

    const confirmed = window.confirm(`¿Desactivar la cuenta de ${user.first_name} ${user.last_name}?`);
    if (!confirmed) return;

    const result = await (window.services?.users?.delete(id) || api.delete(`/users/${id}`));

    if (result && result.error) {
        UI.notify(`No se pudo desactivar el usuario: ${result.error}`, 'error');
        return;
    }

    UI.notify('Usuario desactivado correctamente.', 'success');
    loadUsers();
}

/* ===================================================================== */
/* Catálogo de docentes                                                  */
/* ===================================================================== */

async function loadTeachers() {
    const grid = document.getElementById('juradosGrid');
    if (!grid) return;

    const teachers = await (window.services?.users?.teachers() || api.get('/users/teachers'));

    if (!Array.isArray(teachers)) {
        grid.innerHTML = `<p class="text-muted" style="padding:.75rem">No se pudieron cargar los docentes.</p>`;
        UI.notify('No se pudieron cargar los docentes.', 'error');
        return;
    }

    // Resumen de la regla de ternas: principales (siempre revisan) y
    // auxiliares/auditores (uno de cada uno al azar).
    const byCategory = { PRINCIPAL: 0, AUXILIAR: 0, AUDITOR: 0 };
    teachers.forEach(t => {
        const key = byCategory[t.category] !== undefined ? t.category : 'AUXILIAR';
        byCategory[key] += 1;
    });
    const summaryEl = document.getElementById('juradosCategorySummary');
    if (summaryEl) {
        summaryEl.innerHTML =
            `<span class="badge badge-primary">${byCategory.PRINCIPAL} principales</span>
             <span class="badge badge-success">${byCategory.AUXILIAR} auxiliares</span>
             <span class="badge badge-warning">${byCategory.AUDITOR} auditores</span>`;
    }

    setText('juradosCount', String(teachers.length));

    if (!teachers.length) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column:1/-1">
                <div class="empty-icon"><i data-lucide="graduation-cap" width="24" height="24"></i></div>
                <p class="empty-title">No hay docentes registrados</p>
                <p class="empty-hint">Registre docentes desde la gestión de usuarios para conformar ternas.</p>
            </div>`;
        UI.refreshIcons();
        return;
    }

    // Reutiliza la plantilla cargada en los formularios de asignación, si existe.
    grid.innerHTML = teachers.map(t => `
        <div class="card card-pad">
            <div class="row gap-3" style="margin-bottom:.875rem">
                <div class="avatar avatar-primary" style="width:2.5rem;height:2.5rem;font-size:.8125rem">
                    ${UI.escapeHTML(UI.initials(t.name))}
                </div>
                <div class="min-w-0">
                    <p class="truncate font-bold" style="color:var(--c-slate-900)">${UI.escapeHTML(t.name || 'Docente')}</p>
                    <span class="text-muted" style="font-size:.75rem">
                        ${UI.escapeHTML(t.department || 'Ingeniería de Sistemas')}
                    </span>
                </div>
                <span class="badge ${CATEGORY_BADGE[t.category] || 'badge-neutral'} shrink-0" style="margin-left:auto">
                    ${UI.escapeHTML(TEACHER_CATEGORY_LABELS[t.category] || 'Auxiliar (al azar)')}
                </span>
            </div>
            <div class="stack-xs" style="border-top:1px solid var(--border-soft);padding-top:.75rem">
                <span class="row gap-2 text-muted" style="font-size:.75rem">
                    <i data-lucide="graduation-cap" width="14" height="14"></i>
                    ${UI.escapeHTML(t.academic_degree || 'Docente evaluador')}
                </span>
                <span class="row gap-2 text-muted" style="font-size:.75rem">
                    <i data-lucide="badge-check" width="14" height="14"></i>
                    Código: ${UI.escapeHTML(t.teacher_code || `DOC-${t.id}`)}
                </span>
            </div>
        </div>`).join('');

    UI.refreshIcons();
}

/* ===================================================================== */
/* Auditoría                                                             */
/* ===================================================================== */

function initAuditView() {
    loadAuditLogs();
    document.getElementById('auditFilterBtn')?.addEventListener('click', () => {
        auditPage = 1;
        filterAuditLogs();
    });
}

async function loadAuditLogs() {
    const tbody = document.getElementById('auditList');
    if (!tbody) return;

    const logs = await (window.services?.reports?.auditLogs() || api.get('/reports/audit-logs'));

    if (!Array.isArray(logs)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los registros.', 'danger', 5);
        UI.notify('No se pudieron cargar los registros de auditoría.', 'error');
        return;
    }

    auditLogsCache = logs;
    auditFiltered = logs;
    auditPage = 1;
    renderAuditLogs(logs);
}

function renderAuditLogs(logs) {
    const tbody = document.getElementById('auditList');
    const counter = document.getElementById('auditCount');
    if (!tbody) return;

    if (counter) counter.textContent = logs.length;

    if (!logs.length) {
        tbody.innerHTML = rowMessage(
            auditLogsCache.length
                ? 'Ningún registro coincide con los filtros aplicados.'
                : 'No hay registros de auditoría.',
            'muted', 5
        );
        setText('auditPageInfo', '');
        renderPagination(document.getElementById('auditPagination'), 1, 1, () => {});
        return;
    }

    // Paginación en cliente para que el historial no estire la página.
    const pageData = paginateList(logs, auditPage, 10);
    auditPage = pageData.page;

    tbody.innerHTML = pageData.items.map(log => {
        const action = String(log.action || '');
        const shortAction = action.length > 42 ? action.slice(0, 42) + '…' : action;
        return `
        <tr>
            <td class="text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(UI.formatDateTime(log.timestamp))}
            </td>
            <td class="font-semibold" style="color:var(--c-slate-800);max-width:10rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${UI.escapeAttr(log.user || 'Sistema')}">
                ${UI.escapeHTML(log.user || 'Sistema')}
            </td>
            <td style="max-width:14rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${UI.escapeAttr(action)}">
                <span class="badge ${actionTone(log.action)}">${UI.escapeHTML(shortAction)}</span>
            </td>
            <td class="text-muted" style="max-width:8rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${UI.escapeAttr((log.entity_type || '—') + ' #' + (log.entity_id || ''))}">
                ${UI.escapeHTML(log.entity_type || '—')} #${UI.escapeHTML(log.entity_id || '')}
            </td>
            <td class="col-actions mono text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(log.ip_address || 'Local')}
            </td>
        </tr>`;
    }).join('');

    setText('auditPageInfo', `Mostrando ${pageData.from}–${pageData.to} de ${pageData.total} eventos`);
    renderPagination(document.getElementById('auditPagination'), pageData.page, pageData.totalPages, (page) => {
        auditPage = page;
        renderAuditLogs(auditFiltered);
    });
}

function filterAuditLogs() {
    const from = document.getElementById('auditFrom')?.value || '';
    const to = document.getElementById('auditTo')?.value || '';
    const action = document.getElementById('auditAction')?.value || '';

    auditFiltered = auditLogsCache.filter(log => {
        const date = normalizeLogDate(log.timestamp);
        return (!from || date >= from)
            && (!to || date <= to)
            && (!action || String(log.action || '').toUpperCase().includes(action));
    });

    renderAuditLogs(auditFiltered);
}

/** Convierte un timestamp de auditoría (dd/mm/yyyy HH:MM o ISO) a yyyy-mm-dd. */
function normalizeLogDate(timestamp) {
    if (!timestamp) return '';

    const raw = String(timestamp);

    // Formato dd/mm/yyyy ...
    const dm = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;

    // Formato ISO (el backend puede devolverlo ya normalizado).
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

    const parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return '';
    return parsed.toISOString().slice(0, 10);
}

/* ===================================================================== */
/* Utilidades locales                                                    */
/* ===================================================================== */

/** Color de badge según el rol del usuario. */
function roleTone(role) {
    return {
        ADMINISTRADOR: 'badge-danger',
        SECRETARIA: 'badge-success',
        JURADO: 'badge-primary',
        TESISTA: 'badge-neutral'
    }[role] || 'badge-neutral';
}

/** Color de badge según el tipo de acción auditada. */
function actionTone(action) {
    const value = String(action || '').toUpperCase();
    if (value.includes('LOGIN')) return 'badge-neutral';
    if (value.includes('CREATE') || value.includes('REGISTRAR')) return 'badge-success';
    if (value.includes('ASSIGN') || value.includes('UPDATE')) return 'badge-warning';
    if (value.includes('DELETE') || value.includes('DESACTIV')) return 'badge-danger';
    return 'badge-primary';
}

function rowMessage(message, tone, colspan) {
    const color = tone === 'danger' ? 'var(--c-red-600)' : 'var(--c-slate-400)';
    return `<tr><td colspan="${colspan || 5}" class="text-center"
                style="padding:2.5rem;color:${color}">${UI.escapeHTML(message)}</td></tr>`;
}

function setText(elementId, value) {
    const el = document.getElementById(elementId);
    if (el) el.textContent = value;
}

function setValue(elementId, value) {
    const el = document.getElementById(elementId);
    if (el) el.value = value;
}

/* --------------------------------------------------------------------- */
/* Paginación reutilizable para las tablas del panel                     */
/* --------------------------------------------------------------------- */

/**
 * Corta una lista y devuelve solo la página solicitada.
 * También normaliza la página a un rango válido (1..totalPages).
 */
function paginateList(items, page, pageSize = 8) {
    const list = Array.isArray(items) ? items : [];
    const size = Math.max(1, Number(pageSize) || 8);
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / size));
    const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (current - 1) * size;

    return {
        items: list.slice(start, start + size),
        page: current,
        pageSize: size,
        totalPages,
        total,
        from: total ? start + 1 : 0,
        to: Math.min(start + size, total),
    };
}

/**
 * Dibuja los controles «« 1 2 3 … »» dentro de un contenedor.
 * `onChange(page)` se invoca al pulsar un control habilitado.
 */
function renderPagination(container, page, totalPages, onChange) {
    if (!container) return;

    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    const chunks = [];
    const addButton = (label, target, { disabled = false, active = false, aria = '' } = {}) => {
        chunks.push(
            `<button type="button"
                     class="btn ${active ? 'btn-primary' : 'btn-outline'} btn-sm"
                     data-page="${target}"
                     aria-label="${UI.escapeAttr(aria || label)}"
                     ${active ? 'aria-current="page"' : ''}
                     ${disabled ? 'disabled' : ''}>${label}</button>`
        );
    };

    // Siempre visibles: primera, última y vecinas de la actual.
    const pages = new Set([1, totalPages]);
    for (let p = page - 1; p <= page + 1; p += 1) {
        if (p >= 1 && p <= totalPages) pages.add(p);
    }
    const ordered = Array.from(pages).sort((a, b) => a - b);

    addButton('&laquo;', page - 1, { disabled: page <= 1, aria: 'Página anterior' });

    let previous = 0;
    ordered.forEach((p) => {
        if (previous && p - previous > 1) {
            chunks.push('<span class="px-1 text-xs text-slate-400" aria-hidden="true">…</span>');
        }
        addButton(String(p), p, { active: p === page, aria: `Página ${p}` });
        previous = p;
    });

    addButton('&raquo;', page + 1, { disabled: page >= totalPages, aria: 'Página siguiente' });

    container.innerHTML = chunks.join('');
    container.querySelectorAll('button[data-page]').forEach((button) => {
        button.addEventListener('click', () => {
            const target = Number(button.dataset.page);
            if (target >= 1 && target <= totalPages && target !== page) onChange(target);
        });
    });
}

/* ===================================================================== */
/* Feriados / días no laborables (alimentan el motor de 15 días hábiles) */
/* ===================================================================== */

const HOLIDAY_SCOPES = {
    NACIONAL: 'Nacional (Perú)',
    REGIONAL_HUANUCO: 'Regional (Huánuco)',
    INSTITUCIONAL: 'Institucional (UNHEVAL)',
};

function initFeriadosView() {
    loadHolidays();
    loadCalendarConfig();
    document.getElementById('holidaysReloadBtn')?.addEventListener('click', loadHolidays);
    document.getElementById('holidayForm')?.addEventListener('submit', createHoliday);

    // Filtros: cada cambio vuelve a la página 1.
    document.getElementById('holidaySearch')?.addEventListener('input', () => {
        holidaysPage = 1;
        applyHolidayFilters();
    });
    document.getElementById('holidayScopeFilter')?.addEventListener('change', () => {
        holidaysPage = 1;
        applyHolidayFilters();
    });
}

/** Indicador visible del plazo base (días hábiles) desde /calendar/config. */
async function loadCalendarConfig() {
    const el = document.getElementById('holidayBaseDays');
    if (!el) return;
    const res = await api.get('/calendar/config');
    if (res && res.error) {
        el.textContent = 'Plazo base del sistema: 15 días hábiles (sin config disponible)';
        return;
    }
    setText('holidayBaseDays', `Plazo base del sistema: ${res.business_days_deadline || 15} días hábiles`);
    setText('holidaysTotalCount', String(res.holidays_count || 0));
    setText('holidayBaseDaysUpdated', res.last_updated || '—');
}

async function loadHolidays() {
    const tbody = document.getElementById('holidaysTbody');
    if (!tbody) return;
    tbody.innerHTML = rowMessage('Cargando calendario…', 'muted', 4);

    const holidays = await api.get('/calendar/holidays');
    if (!Array.isArray(holidays)) {
        tbody.innerHTML = rowMessage(
            'No se pudo cargar el calendario: ' + ((holidays && holidays.error) || 'error'), 'danger', 4);
        return;
    }

    holidaysCache = holidays;
    applyHolidayFilters();
}

function applyHolidayFilters() {
    const term = (document.getElementById('holidaySearch')?.value || '').trim().toLowerCase();
    const scope = document.getElementById('holidayScopeFilter')?.value || '';

    const list = holidaysCache.filter(h => {
        const haystack = `${h.date || ''} ${h.description || ''} ${HOLIDAY_SCOPES[h.scope] || h.scope || ''}`
            .toLowerCase();
        return (!term || haystack.includes(term)) && (!scope || h.scope === scope);
    });

    renderHolidays(list);
}

function renderHolidays(list) {
    const tbody = document.getElementById('holidaysTbody');
    if (!tbody) return;

    setText('holidaysCount', String(list.length));

    if (!list.length) {
        tbody.innerHTML = rowMessage(
            holidaysCache.length
                ? 'Ningún feriado coincide con los filtros aplicados.'
                : 'No hay feriados registrados.',
            'muted', 4
        );
        setText('holidaysPageInfo', '');
        renderPagination(document.getElementById('holidaysPagination'), 1, 1, () => {});
        return;
    }

    // Paginación en cliente: el calendario no crece sin límite.
    const pageData = paginateList(list, holidaysPage, 5);
    holidaysPage = pageData.page;

    tbody.innerHTML = pageData.items.map(h => `
        <tr>
            <td class="mono font-semibold">${UI.escapeHTML(h.date || '')}</td>
            <td>${UI.escapeHTML(h.description || '')}</td>
            <td><span class="badge badge-neutral">${UI.escapeHTML(HOLIDAY_SCOPES[h.scope] || h.scope || 'NACIONAL')}</span></td>
            <td class="col-actions">
                <button type="button" class="btn btn-danger btn-sm" onclick="deleteHoliday(${Number(h.id)})"
                        title="Eliminar feriado">
                    <i data-lucide="trash-2" width="14" height="14"></i><span>Eliminar</span>
                </button>
            </td>
        </tr>`).join('');
    UI.refreshIcons();

    setText('holidaysPageInfo', `Mostrando ${pageData.from}–${pageData.to} de ${pageData.total} feriados`);
    renderPagination(document.getElementById('holidaysPagination'), pageData.page, pageData.totalPages, (page) => {
        holidaysPage = page;
        renderHolidays(list);
    });
}

async function createHoliday(event) {
    event.preventDefault();
    const date = document.getElementById('holidayDate')?.value;
    const description = (document.getElementById('holidayDescription')?.value || '').trim();
    const scope = document.getElementById('holidayScope')?.value || 'NACIONAL';
    if (!date || !description) {
        UI.notify('Complete la fecha y la descripción.', 'error');
        return;
    }

    const res = await api.post('/calendar/holidays', { date, description, scope });
    if (res && res.error) { UI.notify(res.error, 'error'); return; }

    UI.notify('Feriado registrado. Los plazos se recalcularon.', 'success');
    document.getElementById('holidayForm')?.reset();
    loadHolidays();
}

async function deleteHoliday(id) {
    const confirmed = window.confirm('¿Eliminar este feriado del calendario?');
    if (!confirmed) return;
    const res = await api.delete(`/calendar/holidays/${id}`);
    if (res && res.error) { UI.notify(res.error, 'error'); return; }
    UI.notify('Feriado eliminado.', 'success');
    loadHolidays();
}

/* ===================================================================== */
/* Supervisión global de expedientes                                     */
/* ===================================================================== */

const SUPERVISION_STAGES = {
    PROYECTO: '1. Proyecto',
    BORRADOR: '2. Borrador',
    SUSTENTACION: '3. Sustentación',
};
let supervisionCache = [];

function initSupervisionView() {
    loadSupervision();
    document.getElementById('supervisionReloadBtn')?.addEventListener('click', loadSupervision);
    // Cada cambio de filtro vuelve a la primera página.
    document.getElementById('supSearch')?.addEventListener('input', () => {
        supervisionPage = 1;
        applySupervisionFilters();
    });
    document.getElementById('supStageFilter')?.addEventListener('change', () => {
        supervisionPage = 1;
        applySupervisionFilters();
    });
    document.getElementById('supStatusFilter')?.addEventListener('change', () => {
        supervisionPage = 1;
        applySupervisionFilters();
    });
}

function supervisionDeadline(t) {
    const light = (t && t.traffic_light && typeof t.traffic_light === 'object') ? t.traffic_light : {};
    const status = String((t && t.status) || '').toUpperCase();
    if (['APROBADO', 'SUSTENTADO', 'RECHAZADO'].includes(status)) {
        return { badge: 'badge-success', label: 'Revisado', overdue: false, risk: false };
    }
    if (light.remaining_days === undefined || light.remaining_days === null) {
        return { badge: 'badge-neutral', label: 'Sin plazo asignado', overdue: false, risk: false };
    }
    const remaining = Math.max(0, Number(light.remaining_days) || 0);
    const overdue = !!light.is_overdue || light.state === 'VENCIDO' || light.color === 'VENCIDO';
    return {
        badge: overdue ? 'badge-danger' : (remaining <= 5 ? 'badge-warning' : 'badge-success'),
        label: overdue ? `Vencido · 15/15 días` : `${15 - remaining}/15 días · quedan ${remaining}`,
        overdue,
        risk: !overdue && remaining <= 5,
    };
}

async function loadSupervision() {
    const tbody = document.getElementById('supervisionTbody');
    if (!tbody) return;
    tbody.innerHTML = rowMessage('Cargando expedientes…', 'muted', 6);

    const theses = await api.get('/theses/');
    if (!Array.isArray(theses)) {
        tbody.innerHTML = rowMessage(
            'No se pudieron cargar los expedientes: ' + ((theses && theses.error) || 'error'), 'danger', 6);
        UI.notify('No se pudo cargar la supervisión global.', 'error');
        return;
    }
    supervisionCache = theses;
    supervisionPage = 1;
    applySupervisionFilters();
}

function applySupervisionFilters() {
    const tbody = document.getElementById('supervisionTbody');
    if (!tbody) return;
    const term = (document.getElementById('supSearch')?.value || '').trim().toLowerCase();
    const stage = (document.getElementById('supStageFilter')?.value || '').toUpperCase();
    const status = (document.getElementById('supStatusFilter')?.value || '').toUpperCase();

    const list = supervisionCache.filter(t => {
        const haystack = [t.expediente_code, t.author, t.title, t.cut_code, t.id]
            .map(v => String(v || '').toLowerCase()).join(' ');
        const matchStage = !stage || String(t.current_stage || '').toUpperCase() === stage;
        const matchStatus = !status || String(t.status || '').toUpperCase() === status;
        return (!term || haystack.includes(term)) && matchStage && matchStatus;
    });

    setText('supervisionCount', String(list.length));
    const deadlines = supervisionCache.map(supervisionDeadline);
    setText('supTotal', String(supervisionCache.length));
    setText('supAtRisk', String(deadlines.filter(d => d.risk).length));
    setText('supOverdue', String(deadlines.filter(d => d.overdue).length));

    if (!list.length) {
        tbody.innerHTML = rowMessage('No hay expedientes con los filtros aplicados.', 'muted', 6);
        setText('supervisionPageInfo', '');
        renderPagination(document.getElementById('supervisionPagination'), 1, 1, () => {});
        return;
    }

    // Paginación en cliente: el panel global no se estira con más expedientes.
    const pageData = paginateList(list, supervisionPage, 10);
    supervisionPage = pageData.page;

    tbody.innerHTML = pageData.items.map(t => {
        const dl = supervisionDeadline(t);
        return `
        <tr>
            <td class="mono font-semibold" style="color:var(--c-primary-dark)">
                ${UI.escapeHTML(t.expediente_code || UI.expedientCode(t.id))}
            </td>
            <td>
                <div class="row gap-2">
                    <div class="avatar avatar-primary">${UI.escapeHTML(UI.initials(t.author))}</div>
                    <span class="font-semibold truncate">${UI.escapeHTML(t.author || 'Tesista')}</span>
                </div>
            </td>
            <td><span class="badge badge-neutral">${UI.escapeHTML(SUPERVISION_STAGES[t.current_stage] || 'Etapa ' + (t.stage || 1))}</span></td>
            <td>${UI.statusBadge(t.status)}</td>
            <td>
                <div class="deadline-cell">
                    <span class="badge ${dl.badge}"><span class="status-dot"></span> ${UI.escapeHTML(dl.label)}</span>
                </div>
            </td>
            <td class="col-actions">
                <a href="../secretaria/ver-expediente.php?id=${encodeURIComponent(t.id)}" class="btn btn-outline btn-sm">
                    <i data-lucide="eye" width="14" height="14"></i><span>Ver</span>
                </a>
            </td>
        </tr>`;
    }).join('');
    UI.refreshIcons();

    setText('supervisionPageInfo', `Mostrando ${pageData.from}–${pageData.to} de ${pageData.total} expedientes`);
    renderPagination(document.getElementById('supervisionPagination'), pageData.page, pageData.totalPages, (page) => {
        supervisionPage = page;
        applySupervisionFilters();
    });
}
