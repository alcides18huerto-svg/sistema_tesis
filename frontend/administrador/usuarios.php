<?php
$page_title  = "Gestión de Usuarios";
$module_name = "Gestión de Usuarios";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Encabezado -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow">Administración</p>
                    <h1 class="page-title">Usuarios del sistema</h1>
                    <p class="page-subtitle">
                        Cree, edite y desactive las cuentas de la comunidad universitaria.
                    </p>
                </div>
                <button type="button" id="addUserBtn" class="btn btn-primary shrink-0">
                    <i data-lucide="user-plus" width="16" height="16"></i>
                    <span>Nuevo usuario</span>
                </button>
            </div>

            <!-- Tabla de usuarios -->
            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Cuentas registradas
                        <span class="badge badge-neutral" id="usersCount">0</span>
                    </div>

                    <div class="row gap-2 row-wrap">
                        <input type="search" id="userSearch" class="input"
                               placeholder="Buscar por nombre o correo…"
                               style="min-width:15rem" aria-label="Buscar usuarios">
                        <select id="roleFilter" class="select" style="width:auto" aria-label="Filtrar por rol">
                            <option value="">Todos los roles</option>
                            <option value="TESISTA">Tesista</option>
                            <option value="JURADO">Jurado</option>
                            <option value="SECRETARIA">Secretaría</option>
                            <option value="ADMINISTRADOR">Administrador</option>
                        </select>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Nombre</th>
                                <th>Correo</th>
                                <th>Rol</th>
                                <th>Estado</th>
                                <th class="col-actions">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="usuariosTbody">
                            <tr>
                                <td colspan="6" class="text-center text-muted" style="padding:2rem">
                                    <span class="spinner"></span> Cargando usuarios…
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Paginación: mantiene la tarjeta con altura controlada -->
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/50">
                    <span id="usersPageInfo" class="text-xs text-slate-500" aria-live="polite"></span>
                    <div id="usersPagination" class="flex flex-wrap items-center gap-1"></div>
                </div>
            </section>

        </div>
    </main>

    <!-- ===== Modal: Nuevo / Editar Usuario ===== -->
    <div id="userModal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
         role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="userModalTitle">
        <div class="modal-panel w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div class="modal-header">
                <h2 id="userModalTitle" class="modal-title">Nuevo usuario</h2>
                <button type="button" id="userModalClose" class="modal-close" aria-label="Cerrar">&times;</button>
            </div>

            <form id="userForm" class="modal-body">
                <input type="hidden" id="uf_id">

                <div class="form-grid">
                    <div class="field">
                        <label for="uf_first_name" class="label">Nombres *</label>
                        <input type="text" id="uf_first_name" class="input" required>
                    </div>
                    <div class="field">
                        <label for="uf_last_name" class="label">Apellidos *</label>
                        <input type="text" id="uf_last_name" class="input" required>
                    </div>
                </div>

                <div class="field">
                    <label for="uf_email" class="label">Correo institucional *</label>
                    <input type="email" id="uf_email" class="input" placeholder="usuario@unheval.edu.pe" required>
                </div>

                <div class="form-grid">
                    <div class="field">
                        <label for="uf_role_id" class="label">Rol *</label>
                        <select id="uf_role_id" class="select" required>
                            <option value="4">Estudiante</option>
                            <option value="3">Docente</option>
                            <option value="2">Secretaría</option>
                            <option value="1">Administrador</option>
                        </select>
                    </div>
                    <div class="field">
                        <label for="uf_password" class="label">
                            Contraseña <span id="uf_password_hint" class="text-muted" style="text-transform:none">*</span>
                        </label>
                        <input type="password" id="uf_password" class="input" autocomplete="new-password"
                               minlength="8" pattern=".{8,}" placeholder="Mínimo 8 caracteres">
                    </div>
                </div>

                <!-- Campos de TESISTA -->
                <div id="uf_student_fields" class="stack-sm" style="border-top:1px solid var(--border-soft);padding-top:.875rem">
                    <div class="form-grid">
                        <div class="field">
                            <label for="uf_student_code" class="label">Código de estudiante *</label>
                            <input type="text" id="uf_student_code" class="input" placeholder="Ej: 2019110234">
                        </div>
                        <div class="field">
                            <label for="uf_school" class="label">Escuela profesional</label>
                            <input type="text" id="uf_school" class="input" placeholder="Ej: Ingeniería de Sistemas">
                        </div>
                    </div>
                    <div class="field">
                        <label for="uf_faculty" class="label">Facultad</label>
                        <input type="text" id="uf_faculty" class="input"
                               placeholder="Ej: Facultad de Ingeniería Industrial y de Sistemas">
                    </div>
                </div>

                <!-- Campos de JURADO -->
                <div id="uf_teacher_fields" class="stack-sm hidden" style="border-top:1px solid var(--border-soft);padding-top:.875rem">
                    <div class="form-grid">
                        <div class="field">
                            <label for="uf_teacher_code" class="label">Código docente</label>
                            <input type="text" id="uf_teacher_code" class="input" placeholder="Ej: DOC-1001">
                        </div>
                        <div class="field">
                            <label for="uf_department" class="label">Departamento</label>
                            <input type="text" id="uf_department" class="input" placeholder="Ej: Ingeniería de Sistemas">
                        </div>
                    </div>
                    <div class="form-grid">
                        <div class="field">
                            <label for="uf_academic_degree" class="label">Grado académico</label>
                            <input type="text" id="uf_academic_degree" class="input"
                                   placeholder="Ej: Doctor en Ciencias de la Computación">
                        </div>
                        <div class="field">
                            <label for="uf_category" class="label">Categoría docente *</label>
                            <select id="uf_category" class="select">
                                <option value="AUXILIAR">Auxiliar (se elige al azar)</option>
                                <option value="AUDITOR">Auditor (se elige al azar)</option>
                                <option value="PRINCIPAL">Principal (siempre revisa)</option>
                            </select>
                        </div>
                    </div>
                    <p class="text-muted" style="font-size:.75rem">
                        Los <strong>principales</strong> integran siempre la terna (Presidente, Secretario y Vocal).
                        De los <strong>auxiliares</strong> y <strong>auditores</strong> se elige uno de cada categoría al azar.
                    </p>
                </div>

                <p id="uf_error" class="form-error hidden"></p>

                <div class="modal-footer">
                    <button type="button" id="userModalCancel" class="btn btn-outline">Cancelar</button>
                    <button type="submit" id="userFormSubmit" class="btn btn-primary">
                        <i data-lucide="save" width="15" height="15"></i>
                        <span>Guardar</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/services/documentService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/stageService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/stageService.js') ?: 1; ?>"></script>
<script src="../js/services/thesisService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/thesisService.js') ?: 1; ?>"></script>
<script src="../js/services/userService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/juryService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/reportService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/notificationService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="administrador.js?v=<?php echo @filemtime(__DIR__ . '/administrador.js') ?: 1; ?>"></script>
