<?php 
$page_title = "Estadísticas y Clustering";
$module_name = "Estadísticas y Clustering";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper animate-fade-in">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--space-6);">
                    <div>
                        <h1 style="margin-bottom:var(--space-1);">Análisis Estadístico con Pandas &amp; NumPy</h1>
                        <p style="color:var(--color-text-muted); font-size:0.85rem;">
                            Datos desde <code style="background:var(--color-surface-hover);padding:2px 6px;border-radius:4px;">GET /api/ai/stats</code>
                        </p>
                    </div>
                    <button class="btn btn-primary" style="font-size:0.85rem;" onclick="loadAIStats()">🔄 Actualizar</button>
                </div>

                <!-- KPI Cards -->
                <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:var(--space-4); margin-bottom:var(--space-6);">
                    <div class="card" style="text-align:center;">
                        <p style="color:var(--color-text-muted); font-size:0.85rem;">Media días evaluación</p>
                        <h2 style="font-size:2rem; color:var(--color-primary);" id="mediaDias">⏳</h2>
                    </div>
                    <div class="card" style="text-align:center;">
                        <p style="color:var(--color-text-muted); font-size:0.85rem;">Desv. Estándar</p>
                        <h2 style="font-size:2rem; color:var(--color-secondary);" id="desvDias">⏳</h2>
                    </div>
                    <div class="card" style="text-align:center;">
                        <p style="color:var(--color-text-muted); font-size:0.85rem;">Tasa Aprobación</p>
                        <h2 style="font-size:2rem; color:var(--color-success);" id="tasaAprobacion">⏳</h2>
                    </div>
                    <div class="card" style="text-align:center;">
                        <p style="color:var(--color-text-muted); font-size:0.85rem;">Tasa Observación</p>
                        <h2 style="font-size:2rem; color:var(--color-warning);" id="tasaObservacion">⏳</h2>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:var(--space-6);">

                    <!-- Distribución por estado -->
                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-4);">Distribución por Estado</h3>
                        <p id="correlacion" style="color:var(--color-text-muted);font-size:0.82rem;margin-bottom:var(--space-4);">Calculando correlación...</p>
                        <div style="display:flex; flex-direction:column; gap:var(--space-3);">
                            <div>
                                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem;">
                                    <span>✅ Aprobado</span><span style="color:var(--color-success);" id="textAprobados">–</span>
                                </div>
                                <div style="background:var(--color-surface-hover); border-radius:4px; height:20px; overflow:hidden;">
                                    <div id="barAprobados" style="width:0%; height:100%; background:var(--color-success); border-radius:4px; transition:width 1s ease;"></div>
                                </div>
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem;">
                                    <span>⚠️ Observado</span><span style="color:var(--color-warning);" id="textObservados">–</span>
                                </div>
                                <div style="background:var(--color-surface-hover); border-radius:4px; height:20px; overflow:hidden;">
                                    <div id="barObservados" style="width:0%; height:100%; background:var(--color-warning); border-radius:4px; transition:width 1s ease;"></div>
                                </div>
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem;">
                                    <span>❌ Rechazado</span><span style="color:var(--color-danger);" id="textRechazados">–</span>
                                </div>
                                <div style="background:var(--color-surface-hover); border-radius:4px; height:20px; overflow:hidden;">
                                    <div id="barRechazados" style="width:0%; height:100%; background:var(--color-danger); border-radius:4px; transition:width 1s ease;"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Clustering K-Means -->
                    <div class="card" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-4);">Clustering K-Means (3 Grupos)</h3>
                        <p style="color:var(--color-text-muted); font-size:0.85rem; margin-bottom:var(--space-4);">
                            Agrupación de expedientes por características similares (área temática + resultado).
                        </p>
                        <div id="clustersContainer" style="display:flex; flex-direction:column; gap:var(--space-3);">
                            <p style="color:var(--color-text-muted); font-size:0.85rem;">
                                El agrupamiento se calcula a partir de los expedientes reales almacenados en la base de datos.
                            </p>
                        </div>
                        <p style="color:var(--color-text-muted); font-size:0.78rem; margin-top:var(--space-3);">
                            Algoritmo: K-Means (k=3) · Módulo: <code>backend/ai/sklearn/unsupervised.py</code>
                        </p>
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
