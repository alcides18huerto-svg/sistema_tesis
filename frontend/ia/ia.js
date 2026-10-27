/**
 * ia.js — Módulo de Inteligencia Artificial y Machine Learning - UNHEVAL
 * Conecta el frontend con los endpoints del backend Flask:
 *   GET  /api/ai/stats              → Estadísticas descriptivas (Pandas/NumPy)
 *   POST /api/ai/predict            → Predicción ML (Random Forest)
 *   POST /api/ai/nlp/keywords       → Extracción de palabras clave (NLP)
 *   POST /api/ai/nlp/similarity     → Similitud entre dos textos (Jaccard)
 *   GET  /api/ai/nlp/wordcloud      → Nube de palabras histórica
 */

function iEscape(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

document.addEventListener('DOMContentLoaded', () => {

    // analisis-tesis.php: análisis inicial automático
    if (document.getElementById('nlpTextInput')) {
        analyzeKeywords();
    }

    // estadisticas.php: cargar stats automáticamente
    if (document.getElementById('mediaDias')) {
        loadAIStats();
    }

    // predicciones.php: ejecutar predicción inicial
    if (document.getElementById('predScore')) {
        runPrediction();
    }
});

function loadSampleAbstract() {
    const samples = [
        "Desarrollo de una arquitectura de microservicios con Docker y Kubernetes para la gestión de proyectos de investigación científica en la UNHEVAL.",
        "Análisis de sentimientos en redes sociales mediante deep learning y modelos BERT aplicado al monitoreo de opinión pública universitaria.",
        "Algoritmos de visión artificial para la detección temprana de plagas en cultivos agrícolas de la región Huánuco usando drones y PyTorch."
    ];
    const chosen = samples[Math.floor(Math.random() * samples.length)];
    document.getElementById('nlpTextInput').value = chosen;
    analyzeKeywords();
}

// ─────────────────────────────────────────────────────────────────────────────
// PREDICCIÓN DE APROBACIÓN — página predicciones.php
// ─────────────────────────────────────────────────────────────────────────────

async function runPrediction() {
    const numObs    = parseInt(document.getElementById('numObs')?.value  ?? 0);
    const numDays   = parseInt(document.getElementById('numDays')?.value ?? 5);
    const areaId    = parseInt(document.getElementById('area')?.value    ?? 1);

    const btn = document.querySelector('[onclick="runPrediction()"]');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Calculando...'; }

    try {
        const result = await api.post('/ai/predict', {
            num_observations: numObs,
            days_elapsed:     numDays,
            area_id:          areaId
        });

        if (result.error || result.isOffline) throw new Error(result.error || 'No se pudo conectar con el modelo.');
        renderPredictionResult(result);

    } catch (e) {
        console.error('[IA] Error en predicción:', e);
        document.getElementById('predScore').textContent = 'Error';
        document.getElementById('predLabel').textContent = 'No se pudo conectar con el modelo.';
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '🔮 Ejecutar Predicción'; }
    }
}

function renderPredictionResult(result) {
    const prob    = result.probability_approval ?? 0;
    const label   = result.prediction === 'PROBABLE_APROBACION' ? 'Probable Aprobación' : 'Riesgo de Observación';
    const color   = result.prediction === 'PROBABLE_APROBACION' ? 'var(--color-success)' : 'var(--color-warning)';
    const gradient = result.prediction === 'PROBABLE_APROBACION'
        ? 'linear-gradient(135deg, var(--color-success), #0284c7)'
        : 'linear-gradient(135deg, var(--color-warning), #ea580c)';

    const scoreEl = document.getElementById('predScore');
    const labelEl = document.getElementById('predLabel');
    const circleEl = document.getElementById('predCircle');
    const confEl  = document.getElementById('predConf');

    if (scoreEl)  scoreEl.textContent = Math.round(prob) + '%';
    if (labelEl)  { labelEl.textContent = label; labelEl.style.color = color; }
    if (circleEl) circleEl.style.background = gradient;
    if (confEl)   confEl.textContent = `Confianza del modelo: ${prob.toFixed(1)}%`;

    // Animar el panel de resultado
    const panel = document.getElementById('resultPanel');
    if (panel) {
        panel.style.transition = 'all 0.4s ease';
        panel.style.boxShadow = `0 0 30px ${result.prediction === 'PROBABLE_APROBACION' ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}`;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// ANÁLISIS NLP — página analisis-tesis.php
// ─────────────────────────────────────────────────────────────────────────────

async function analyzeKeywords() {
    const text = document.getElementById('nlpTextInput')?.value?.trim();
    if (!text) { alert('⚠️ Ingrese el texto de la tesis para analizar.'); return; }

    const btn = document.querySelector('[onclick="analyzeKeywords()"]');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Analizando...'; }

    try {
        const result = await api.post('/ai/nlp/keywords', { text, top_n: 12 });

        if (result.error || result.isOffline || !result.keywords) {
            throw new Error(result.error || 'No se pudieron extraer palabras clave.');
        }
        renderWordCloud(result.keywords);
    } catch (e) {
        console.error('[IA] Error en análisis NLP:', e);
        const container = document.getElementById('wordCloudContainer');
        if (container) container.innerHTML = `<p style="color:var(--color-danger);">No se pudo analizar el texto: ${iEscape(e.message)}</p>`;
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '🔍 Extraer Palabras Clave'; }
    }
}

async function analyzeSimilarity() {
    const t1 = document.getElementById('simText1')?.value?.trim();
    const t2 = document.getElementById('simText2')?.value?.trim();

    if (!t1 || !t2) { alert('⚠️ Ingrese ambos textos para calcular la similitud.'); return; }

    const btn = document.querySelector('[onclick="analyzeSimilarity()"]');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Calculando...'; }

    try {
        const result = await api.post('/ai/nlp/similarity', { text1: t1, text2: t2 });
        if (result.error || result.isOffline) throw new Error(result.error || 'No se pudo calcular la similitud.');
        renderSimilarityResult(result.similarity_percent, result.label);
    } catch (e) {
        console.error('[IA] Error en similitud:', e);
        const el = document.getElementById('simResult');
        if (el) {
            el.innerHTML = `<p style="color:var(--color-danger);text-align:center;padding:var(--space-4);">No se pudo calcular la similitud: ${iEscape(e.message)}</p>`;
            el.style.display = 'block';
        }
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '📐 Calcular Similitud'; }
    }
}

function renderWordCloud(keywords) {
    const container = document.getElementById('wordCloudContainer');
    if (!container) return;

    if (!keywords || keywords.length === 0) {
        container.innerHTML = '<p style="color:var(--color-text-muted);">No se encontraron palabras relevantes.</p>';
        return;
    }

    const maxFreq = keywords[0].frequency || 1;
    const colors  = ['var(--color-primary)', 'var(--color-secondary)', 'var(--color-accent)', 'var(--color-success)', 'var(--color-warning)'];

    container.innerHTML = keywords.map((kw, i) => {
        const size = 0.85 + (kw.frequency / maxFreq) * 1.6;
        const color = colors[i % colors.length];
        return `<span style="font-size:${size.toFixed(2)}rem; color:${color}; cursor:default; transition:transform 0.2s;"
                      title="${kw.frequency} aparición(es)"
                      onmouseover="this.style.transform='scale(1.15)'" onmouseout="this.style.transform=''">
                  ${escapeHTMLStr(kw.word)}
                </span>`;
    }).join('');

    const info = document.getElementById('wordCloudInfo');
    if (info) info.textContent = `${keywords.length} palabras clave extraídas con NLP (tokenización + stopwords ES).`;
}

function renderSimilarityResult(pct, label) {
    const el = document.getElementById('simResult');
    if (!el) return;

    const colors = { 'Alta': 'var(--color-danger)', 'Media': 'var(--color-warning)', 'Baja': 'var(--color-success)' };
    const color  = colors[label] || 'var(--color-primary)';
    const icons  = { 'Alta': '🔴', 'Media': '🟡', 'Baja': '🟢' };

    el.innerHTML = `
        <div style="text-align:center; padding:var(--space-4);">
            <div style="font-size:3rem; font-weight:bold; color:${color};">${icons[label] || ''} ${pct.toFixed(1)}%</div>
            <p style="font-size:1.1rem; font-weight:600; color:${color}; margin-top:var(--space-2);">Similitud ${label}</p>
            <p style="color:var(--color-text-muted); font-size:0.82rem; margin-top:var(--space-2);">Algoritmo: Similitud de Jaccard sobre tokens de 3+ caracteres</p>
            <div style="background:var(--color-surface-hover); border-radius:8px; height:12px; margin-top:var(--space-3); overflow:hidden;">
                <div style="width:${Math.min(pct, 100)}%; height:100%; background:${color}; border-radius:8px; transition:width 0.8s ease;"></div>
            </div>
        </div>`;
    el.style.display = 'block';
}

// ─────────────────────────────────────────────────────────────────────────────
// ESTADÍSTICAS — página estadisticas.php
// ─────────────────────────────────────────────────────────────────────────────

async function loadAIStats() {
    try {
        const data = await api.get('/ai/stats');
        if (data.error || data.isOffline) throw new Error(data.error || 'No se pudieron cargar las estadísticas.');
        const stats = data;

        // Actualizar KPI cards
        setStatVal('mediaDias',     stats.media_dias?.toFixed(1) ?? '–');
        setStatVal('desvDias',      stats.desviacion_dias?.toFixed(1) ?? '–');

        const dist  = stats.distribucion_resultados || {};
        const total = stats.total_tesis || 1;
        const aprobados  = dist['APROBADO']  || 0;
        const observados = dist['OBSERVADO'] || 0;
        const rechazados = dist['RECHAZADO'] || 0;

        const pctA = ((aprobados  / total) * 100).toFixed(1);
        const pctO = ((observados / total) * 100).toFixed(1);
        const pctR = ((rechazados / total) * 100).toFixed(1);

        setStatVal('tasaAprobacion',  pctA + '%');
        setStatVal('tasaObservacion', pctO + '%');

        // Barras de distribución
        setBar('barAprobados',  'textAprobados',  aprobados,  pctA, total);
        setBar('barObservados', 'textObservados', observados, pctO, total);
        setBar('barRechazados', 'textRechazados', rechazados, pctR, total);

        // Correlación observaciones-días
        const corrEl = document.getElementById('correlacion');
        if (corrEl) {
            const c = stats.correlacion_obs_dias?.toFixed(3) ?? '–';
            corrEl.textContent = `Correlación obs.↔días: ${c}`;
        }

    } catch (e) {
        console.warn('[IA Stats] Error:', e);
        const mediaEl = document.getElementById('mediaDias');
        if (mediaEl) mediaEl.textContent = 'Error';
        const desvEl = document.getElementById('desvDias');
        if (desvEl) desvEl.textContent = 'Error';
    }
}

function setStatVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function setBar(barId, textId, count, pct, total) {
    const bar  = document.getElementById(barId);
    const text = document.getElementById(textId);
    if (bar)  { setTimeout(() => bar.style.width  = pct + '%', 100); }
    if (text) text.textContent = `${count} (${pct}%)`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilidad compartida
// ─────────────────────────────────────────────────────────────────────────────
function escapeHTMLStr(str) {
    const d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
}

function updateRangeLabel(inputId, labelId) {
    const val = document.getElementById(inputId)?.value;
    const lbl = document.getElementById(labelId);
    if (!val || !lbl) return;
    if (inputId === 'numObs')  lbl.textContent = val + ' observaciones registradas';
    if (inputId === 'numDays') lbl.textContent = val + ' de 15 días hábiles';
}
