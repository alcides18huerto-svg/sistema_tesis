<?php 
$page_title = "Registrar Tesis";
$module_name = "Nuevo Expediente";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper">
                <h1 style="margin-bottom:var(--space-6);">Registrar Nueva Tesis</h1>
                <div class="glass-panel" style="padding:var(--space-6); max-width:700px;">
                    <form id="registerForm">
                        <div class="form-group"><label class="form-label">Título de la Tesis</label><input type="text" id="regTitle" class="form-input" placeholder="Título completo" required></div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:var(--space-4);">
                            <div class="form-group"><label class="form-label">Código Estudiante</label><input type="text" id="regStudentCode" class="form-input" placeholder="Ej: 2019050123" required></div>
                            <div class="form-group"><label class="form-label">Escuela</label><input type="text" id="regSchool" class="form-input" placeholder="Ej: Ingeniería de Sistemas"></div>
                        </div>
                        <div class="form-group"><label class="form-label">Asesor Propuesto</label><input type="text" id="regAdvisor" class="form-input" placeholder="Nombre del asesor"></div>
                        <div class="form-group"><label class="form-label">Número de Expediente (opcional)</label><input type="text" id="regExpediente" class="form-input" placeholder="Ej: EXP-2026-001"></div>
                        <button type="submit" class="btn btn-primary" style="width:100%; padding:var(--space-3); margin-top:var(--space-4);">Registrar Expediente</button>
                    </form>
                    <div id="regResult" style="margin-top:var(--space-4); display:none;"></div>
                </div>
            </div>
        
<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="tesis.js"></script>

