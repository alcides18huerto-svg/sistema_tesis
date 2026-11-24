<?php 
$page_title = "Predicciones con Machine Learning";
$module_name = "Predicciones con Machine Learning";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper animate-fade-in">
                <h1 style="margin-bottom:var(--space-2);">Predicción de Resultado de Evaluación</h1>
                <p style="color:var(--color-text-muted); margin-bottom:var(--space-6);">
                    Modelo entrenado con Scikit-learn (Random Forest) sobre datos históricos de evaluaciones.
                    Conectado a <code style="background:var(--color-surface-hover);padding:2px 6px;border-radius:4px;">POST /api/ai/predict</code>
                </p>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:var(--space-6);">

                    <!-- Panel de entrada -->
                    <div class="glass-panel" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-4);">📋 Ingresar datos del expediente</h3>

                        <div class="form-group">
                            <label class="form-label">Número de observaciones previas</label>
                            <input type="number" class="form-input" id="numObs" value="2" min="0" max="20"
                                   oninput="updateRangeLabel('numObs', 'lblObs')">
                            <p id="lblObs" style="color:var(--color-text-muted);font-size:0.8rem;margin-top:4px;">2 observaciones registradas</p>
                        </div>

                        <div class="form-group">
                            <label class="form-label">Días transcurridos desde registro</label>
                            <input type="range" class="form-input" id="numDays" value="8" min="1" max="15" style="padding:4px;"
                                   oninput="updateRangeLabel('numDays', 'lblDays')">
                            <p id="lblDays" style="color:var(--color-text-muted);font-size:0.8rem;margin-top:4px;">8 de 15 días hábiles</p>
                        </div>

                        <div class="form-group">
                            <label class="form-label">Área temática de la tesis</label>
                            <select class="form-input" id="area">
                                <option value="1">🤖 Inteligencia Artificial</option>
                                <option value="2">💻 Ingeniería de Software</option>
                                <option value="3">🌐 Redes y Telecomunicaciones</option>
                                <option value="4">🗃️ Base de Datos</option>
                            </select>
                        </div>

                        <button class="btn btn-primary" id="predictBtn"
                                style="width:100%; padding:var(--space-3); font-size:1rem;"
                                onclick="runPrediction()">
                            🔮 Ejecutar Predicción
                        </button>

                        <div style="margin-top:var(--space-4); padding:var(--space-3); background:var(--color-surface-hover); border-radius:8px; font-size:0.8rem; color:var(--color-text-muted);">
                            <strong>Endpoint:</strong> <code>POST /api/ai/predict</code><br>
                            <strong>Modelo:</strong> RandomForestClassifier (n_estimators=20)
                        </div>
                    </div>

                    <!-- Panel de resultado -->
                    <div class="card" style="padding:var(--space-6);" id="resultPanel">
                        <h3 style="margin-bottom:var(--space-4);">📊 Resultado del Modelo</h3>

                        <div style="text-align:center; padding:var(--space-6);">
                            <div id="predCircle" style="width:140px; height:140px; border-radius:50%;
                                 background:linear-gradient(135deg, var(--color-success), var(--color-accent));
                                 display:flex; align-items:center; justify-content:center;
                                 margin:0 auto var(--space-4); box-shadow:0 0 30px rgba(16,185,129,0.4);
                                 transition: all 0.4s ease;">
                                <span style="font-size:2rem; font-weight:bold; color:white;" id="predScore">—</span>
                            </div>
                            <h2 style="color:var(--color-text-muted); margin-bottom:var(--space-2);" id="predLabel">Sin calcular</h2>
                            <p style="color:var(--color-text-muted); font-size:0.85rem;" id="predConf">Ejecute la predicción para ver el resultado real.</p>
                        </div>

                        <div style="margin-top:var(--space-4); padding-top:var(--space-4); border-top:1px solid var(--glass-border);">
                            <p style="color:var(--color-text-muted); font-size:0.78rem;">
                                RandomForestClassifier (Scikit-learn) · Resultado calculado por el backend a partir de los
                                parámetros ingresados.
                            </p>
                        </div>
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
<script src="ia.js"></script>
