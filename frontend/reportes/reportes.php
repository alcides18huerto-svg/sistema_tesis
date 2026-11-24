<?php 
$page_title = "Reportes";
$module_name = "Generación de Reportes";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper">
                <h1 style="margin-bottom:var(--space-6);">Reportes Institucionales</h1>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:var(--space-6);">
                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-2);">📋 Reporte de Expedientes</h3>
                        <p style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);">Listado general de todas las tesis con sus estados actuales, fechas y jurados asignados.</p>
                        <div class="form-group">
                            <label class="form-label">Rango de fechas</label>
                            <div style="display:flex; gap:var(--space-2);"><input type="date" class="form-input"><input type="date" class="form-input"></div>
                        </div>
                        <button class="btn btn-primary" style="width:100%;" data-report="expedientes">Generar PDF</button>
                    </div>

                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-2);">📊 Reporte Estadístico</h3>
                        <p style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);">Métricas de aprobación, observación y rechazo por facultad y periodo académico.</p>
                        <div class="form-group">
                            <label class="form-label">Periodo</label>
                            <select class="form-input">
                                <option>2026-I</option><option>2025-II</option><option>2025-I</option>
                            </select>
                        </div>
                        <button class="btn btn-primary" style="width:100%;" data-report="estadisticas">Generar PDF</button>
                    </div>

                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-2);">⏱️ Reporte de Plazos</h3>
                        <p style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);">Control de cumplimiento de los 15 días hábiles. Incluye expedientes vencidos y alertas.</p>
                        <div class="form-group">
                            <label class="form-label">Estado del plazo</label>
                            <select class="form-input">
                                <option>Todos</option><option>Vencidos</option><option>Próximos a vencer</option><option>Dentro de plazo</option>
                            </select>
                        </div>
                        <button class="btn btn-primary" style="width:100%;" data-report="plazos">Generar PDF</button>
                    </div>

                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-2);">🛡️ Reporte de Auditoría</h3>
                        <p style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);">Registro completo de acciones realizadas en el sistema por usuario y periodo.</p>
                        <div class="form-group">
                            <label class="form-label">Usuario</label>
                            <select class="form-input">
                                <option>Todos los usuarios</option><option>Administradores</option><option>Secretaría</option>
                            </select>
                        </div>
                        <button class="btn btn-primary" style="width:100%;" data-report="auditoria">Generar PDF</button>
                    </div>
                </div>
            </div>
        
<?php include '../includes/footer.php'; ?>
<script src="../js/config.js"></script>
<script src="../js/api.js"></script>
<script src="../js/services/documentService.js"></script>
<script src="../js/services/stageService.js"></script>
<script src="../js/services/thesisService.js"></script>
<script src="../js/services/userService.js"></script>
<script src="../js/services/juryService.js"></script>
<script src="../js/services/reportService.js"></script>
<script src="../js/services/notificationService.js"></script>
<script src="../js/auth.js"></script>
<script src="reportes.js"></script>

