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

/** Caché de logs para el filtrado por rango de fechas. */
let auditLogsCache = [];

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

    setupUserModal();
});

/* ===================================================================== */
/* Dashboard                                                             */
/* ===================================================================== */

async function loadOverview() {
    const data = await api.get('/reports/overview');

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
    const logs = await api.get('/reports/audit-logs');

    if (!Array.isArray(logs)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los registros.', 'danger', 3);
        return;
    }

    if (!logs.length) {
        tbody.innerHTML = rowMessage('Sin registros recientes.', 'muted', 3);
        return;
    }

    tbody.innerHTML = logs.slice(0, 5).map(log => `
        <tr>
            <td class="text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(UI.formatDateTime(log.timestamp))}
            </td>
            <td>
                <span class="badge ${actionTone(log.action)}">${UI.escapeHTML(log.action)}</span>
                <span style="margin-left:.4rem;color:var(--c-slate-700)">
                    ${UI.escapeHTML(log.user || 'Sistema')}
                </span>
                <span class="text-muted" style="font-size:.75rem">
                    · ${UI.escapeHTML(log.entity_type || '')} #${UI.escapeHTML(log.entity_id || '')}
                </span>
            </td>
            <td class="col-actions mono text-muted" style="font-size:.75rem">
                ${UI.escapeHTML(log.ip_address || 'Local')}
            </td>
        </tr>`).join('');
}

/* ===================================================================== */
/* Usuarios                                                              */
/* ===================================================================== */

function initUsersView() {
    loadUsers();

    const search = document.getElementById('userSearch');
    const roleFilter = document.getElementById('roleFilter');
    if (search) search.addEventListener('input', filterUsers);
    if (roleFilter) roleFilter.addEventListener('change', filterUsers);

    document.getElementById('addUserBtn')?.addEventListener('click', () => openUserModal());
}

async function loadUsers() {
    const tbody = document.getElementById('usuariosTbody');
    if (!tbody) return;

    const [users, teachers] = await Promise.all([
        api.get('/users/'),
        api.get('/users/teachers')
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
    filterUsers();
}

function filterUsers() {
    const term = (document.getElementById('userSearch')?.value || '').trim().toLowerCase();
    const role = document.getElementById('roleFilter')?.value || '';

    const filtered = usersCache.filter(user => {
        const haystack = `${user.first_name} ${user.last_name} ${user.email}`.toLowerCase();
        return haystack.includes(term) && (!role || user.role === role);
    });

    renderUsers(filtered);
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
        return;
    }

    tbody.innerHTML = users.map(u => `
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
                            style="color:var(--c-green-700,#00703c);border-color:var(--c-green-200,#bbf7d0)"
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

    const result = await api.post(`/users/${id}/unlock`);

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

    modal.classList.remove('hidden');
    UI.refreshIcons();

    // El foco entra en el modal (accesibilidad básica).
    document.getElementById('uf_first_name')?.focus();
}

function closeUserModal() {
    document.getElementById('userModal')?.classList.add('hidden');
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
        ? await api.put(`/users/${id}`, payload)
        : await api.post('/users/', payload);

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

    const result = await api.delete(`/users/${id}`);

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

    const teachers = await api.get('/users/teachers');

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
    document.getElementById('auditFilterBtn')?.addEventListener('click', filterAuditLogs);
}

async function loadAuditLogs() {
    const tbody = document.getElementById('auditList');
    if (!tbody) return;

    const logs = await api.get('/reports/audit-logs');

    if (!Array.isArray(logs)) {
        tbody.innerHTML = rowMessage('No se pudieron cargar los registros.', 'danger', 5);
        UI.notify('No se pudieron cargar los registros de auditoría.', 'error');
        return;
    }

    auditLogsCache = logs;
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
        return;
    }

    tbody.innerHTML = logs.map(log => `
        <tr>
            <td class="text-muted" style="font-size:.75rem;white-space:nowrap">
                ${UI.escapeHTML(UI.formatDateTime(log.timestamp))}
            </td>
            <td class="font-semibold" style="color:var(--c-slate-800)">
                ${UI.escapeHTML(log.user || 'Sistema')}
            </td>
            <td><span class="badge ${actionTone(log.action)}">${UI.escapeHTML(log.action)}</span></td>
            <td class="text-muted">
                ${UI.escapeHTML(log.entity_type || '—')} #${UI.escapeHTML(log.entity_id || '')}
            </td>
            <td class="col-actions mono text-muted" style="font-size:.75rem">
                ${UI.escapeHTML(log.ip_address || 'Local')}
            </td>
        </tr>`).join('');
}

function filterAuditLogs() {
    const from = document.getElementById('auditFrom')?.value || '';
    const to = document.getElementById('auditTo')?.value || '';
    const action = document.getElementById('auditAction')?.value || '';

    const filtered = auditLogsCache.filter(log => {
        const date = normalizeLogDate(log.timestamp);
        return (!from || date >= from)
            && (!to || date <= to)
            && (!action || String(log.action || '').toUpperCase().includes(action));
    });

    renderAuditLogs(filtered);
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
        DOCENTE: 'badge-primary',
        JURADO: 'badge-primary',
        ESTUDIANTE: 'badge-neutral'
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
