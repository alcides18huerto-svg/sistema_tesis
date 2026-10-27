<?php 
$page_title = "Listado de Tesis";
$module_name = "Repositorio de Tesis";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper animate-fade-in">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--space-6);">
                    <h1>Listado General de Tesis</h1>
                    <div style="display:flex; gap:var(--space-2);">
                        <input type="text" id="searchInput" class="form-input" placeholder="🔍 Buscar título o autor..." style="width:260px;" oninput="filterTheses()">
                        <select id="statusFilter" class="form-input" style="width:160px;" onchange="filterTheses()">
                            <option value="">Todos los estados</option>
                            <option value="REGISTRADO">Registrado</option>
                            <option value="EN_REVISION">En Revisión</option>
                            <option value="APROBADO">Aprobado</option>
                            <option value="OBSERVADO">Observado</option>
                            <option value="RECHAZADO">Rechazado</option>
                        </select>
                        <button class="btn btn-primary" onclick="window.location.href='registrar.php'">+ Nueva Tesis</button>
                    </div>
                </div>

                <!-- Contador de resultados -->
                <p id="result-count" style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);"></p>

                <!-- Grid de tarjetas de tesis -->
                <div id="theses-grid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(350px, 1fr)); gap:var(--space-4);">
                    <div style="grid-column:1/-1; text-align:center; padding:var(--space-8); color:var(--color-text-muted);">
                        <div style="font-size:2rem; margin-bottom:var(--space-3);">⏳</div>
                        <p>Cargando expedientes desde el servidor...</p>
                    </div>
                </div>
            </div>

<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="tesis.js"></script>
        
<?php include '../includes/footer.php'; ?>
