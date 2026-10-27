<?php 
$page_title = "Módulo IA";
$module_name = "Inteligencia Artificial y Machine Learning";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper">
                <h1 style="margin-bottom:var(--space-2);">Centro de Inteligencia Artificial</h1>
                <p style="color:var(--color-text-muted); margin-bottom:var(--space-6);">Herramientas de análisis avanzado para gestión de tesis. Powered by Pandas, Scikit-learn, TensorFlow & PyTorch.</p>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:var(--space-6);">
                    <div class="ia-card" onclick="window.location.href='analisis-tesis.php'">
                        <div class="ia-icon">📊</div>
                        <h3 style="margin-bottom:var(--space-2);">Análisis de Texto (NLP)</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Procesamiento de lenguaje natural sobre los títulos y contenidos de las tesis. Extracción de temas clave y similitud textual.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">NLTK · Scikit-learn · TF-IDF</p>
                    </div>
                    <div class="ia-card" onclick="window.location.href='predicciones.php'">
                        <div class="ia-icon">🔮</div>
                        <h3 style="margin-bottom:var(--space-2);">Predicción de Aprobación</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Modelo de Machine Learning que estima la probabilidad de aprobación basado en patrones históricos de evaluaciones.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">Árboles de Decisión · Random Forest · SVM</p>
                    </div>
                    <div class="ia-card" onclick="window.location.href='estadisticas.php'">
                        <div class="ia-icon">📈</div>
                        <h3 style="margin-bottom:var(--space-2);">Estadísticas y Clustering</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Agrupación de expedientes por características. Análisis descriptivo e inferencial de los datos académicos.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">Pandas · NumPy · K-Means · SciPy</p>
                    </div>
                    <div class="ia-card">
                        <div class="ia-icon">🧠</div>
                        <h3 style="margin-bottom:var(--space-2);">Deep Learning (Experimental)</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Redes neuronales para clasificación avanzada de documentos y detección de patrones complejos.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">TensorFlow · PyTorch · Keras</p>
                    </div>
                    <div class="ia-card">
                        <div class="ia-icon">👁️</div>
                        <h3 style="margin-bottom:var(--space-2);">Visión Computacional</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Análisis visual de documentos PDF: detección de estructura, validación de formato y extracción de tablas.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">OpenCV · Pillow · Tesseract OCR</p>
                    </div>
                    <div class="ia-card">
                        <div class="ia-icon">📉</div>
                        <h3 style="margin-bottom:var(--space-2);">Visualización de Datos</h3>
                        <p style="color:var(--color-text-muted); font-size:0.9rem;">Gráficos interactivos y reportes visuales generados automáticamente por el motor de análisis de datos.</p>
                        <p style="color:var(--color-accent); font-size:0.85rem; margin-top:var(--space-3);">Matplotlib · Seaborn · Chart.js</p>
                    </div>
                </div>
            </div>
        
<?php include '../includes/footer.php'; ?>
