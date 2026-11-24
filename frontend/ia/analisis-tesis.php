<?php 
$page_title = "Análisis de Tesis por IA";
$module_name = "Análisis NLP de Tesis";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper animate-fade-in">
                <h1 style="margin-bottom:var(--space-2);">Análisis de Texto con NLP y Similitud Semántica</h1>
                <p style="color:var(--color-text-muted); margin-bottom:var(--space-6);">
                    Extracción de palabras clave y cálculo de similitud jaccard/TF-IDF.
                    Conectado a <code style="background:var(--color-surface-hover);padding:2px 6px;border-radius:4px;">POST /api/ai/nlp/keywords</code>
                    y <code style="background:var(--color-surface-hover);padding:2px 6px;border-radius:4px;">POST /api/ai/nlp/similarity</code>
                </p>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:var(--space-6);">
                    <!-- Módulo 1: Nube de Palabras Clave y Extracción NLP -->
                    <div class="glass-panel" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-4);">🔤 Extracción de Palabras Clave (NLP)</h3>
                        
                        <div class="form-group">
                            <label class="form-label">Texto o resumen de la tesis a analizar</label>
                            <textarea id="nlpTextInput" class="form-input" rows="4" style="resize:vertical; width:100%; font-size:0.88rem;" placeholder="Ingrese o pegue el resumen o título de la tesis para extraer sus conceptos fundamentales...">Implementación de un sistema de inteligencia artificial y machine learning basado en redes neuronales y visión por computadora para la clasificación y análisis de datos en la gestión académica universitaria de la UNHEVAL.</textarea>
                        </div>

                        <div style="display:flex; gap:var(--space-2); margin-bottom:var(--space-4);">
                            <button class="btn btn-primary" onclick="analyzeKeywords()" style="flex:1;">
                                🔍 Extraer Palabras Clave
                            </button>
                            <button class="btn btn-outline" onclick="loadSampleAbstract()" style="font-size:0.85rem;" title="Cargar texto de ejemplo">
                                📋 Ejemplo
                            </button>
                        </div>

                        <h4 style="margin-bottom:var(--space-2); font-size:0.95rem; color:var(--color-text-main);">Nube de Palabras Dinámica</h4>
                        <div id="wordCloudContainer" style="background:var(--color-surface-hover); border-radius:12px; padding:var(--space-6); text-align:center; min-height:220px; display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:var(--space-2); border:1px solid var(--glass-border);">
                            <span style="font-size:2.3rem; color:var(--color-primary);">Machine Learning</span>
                            <span style="font-size:1.8rem; color:var(--color-secondary);">Inteligencia Artificial</span>
                            <span style="font-size:1.5rem; color:var(--color-accent);">Redes Neuronales</span>
                            <span style="font-size:1.2rem; color:var(--color-warning);">Clasificación</span>
                            <span style="font-size:1.6rem; color:var(--color-success);">Análisis de Datos</span>
                            <span style="font-size:1.1rem; color:var(--color-text-muted);">Gestión Académica</span>
                            <span style="font-size:1.4rem; color:var(--color-primary);">UNHEVAL</span>
                            <span style="font-size:1.2rem; color:var(--color-secondary);">Visión Computadora</span>
                        </div>
                        <p id="wordCloudInfo" style="color:var(--color-text-muted); font-size:0.82rem; margin-top:var(--space-3);">
                            Extraído mediante tokenización, lematización y eliminación de stopwords en español.
                        </p>
                    </div>

                    <!-- Módulo 2: Similitud entre Tesis / Textos -->
                    <div class="glass-panel" style="padding:var(--space-6);">
                        <h3 style="margin-bottom:var(--space-4);">📐 Comparación y Similitud entre Tesis</h3>
                        
                        <div class="form-group">
                            <label class="form-label">Texto / Tesis A</label>
                            <textarea id="simText1" class="form-input" rows="2" style="resize:vertical; width:100%; font-size:0.85rem;">Sistema de gestión y revisión automatizada de expedientes de titulación mediante algoritmos de aprendizaje automático.</textarea>
                        </div>

                        <div class="form-group">
                            <label class="form-label">Texto / Tesis B</label>
                            <textarea id="simText2" class="form-input" rows="2" style="resize:vertical; width:100%; font-size:0.85rem;">Implementación de un sistema web para el control normativo y evaluación de tesis usando machine learning en ingeniería.</textarea>
                        </div>

                        <button class="btn btn-primary" onclick="analyzeSimilarity()" style="width:100%; margin-bottom:var(--space-4);">
                            📐 Calcular Similitud Semántica
                        </button>

                        <div id="simResult" style="display:none; background:var(--color-surface-hover); border-radius:12px; padding:var(--space-3); border:1px solid var(--glass-border); margin-bottom:var(--space-4);"></div>

                        <h4 style="margin-bottom:var(--space-2); font-size:0.95rem; color:var(--color-text-main);">Matriz de Similitud</h4>
                        <p style="color:var(--color-text-muted); font-size:0.82rem;">
                            Seleccione dos textos y pulse "Calcular Similitud Semántica" para obtener el resultado real.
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
