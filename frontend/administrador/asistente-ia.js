/**
 * asistente-ia.js — Conexión del asistente IA externo (LLM) y revisión de tesis
 * Sistema de Tesis UNHEVAL — Panel Administrativo
 *
 * Endpoints: /api/ai/llm/config, /api/ai/llm/test, /api/ai/llm-review/<id>
 */

/* Plantillas de proveedores compatibles con OpenAI */
const PROVIDERS = {
    openai:     { base: 'https://api.openai.com/v1',            model: 'gpt-4o-mini' },
    groq:       { base: 'https://api.groq.com/openai/v1',       model: 'llama-3.3-70b-versatile' },
    deepseek:   { base: 'https://api.deepseek.com/v1',          model: 'deepseek-chat' },
    openrouter: { base: 'https://openrouter.ai/api/v1',         model: 'openai/gpt-4o-mini' },
    gemini:     { base: 'https://generativelanguage.googleapis.com/v1beta/openai/', model: 'gemini-2.0-flash' },
};

document.addEventListener('DOMContentLoaded', () => {
    loadConfig();
    loadTheses();
});

/* ===================================================================== */
/* Utilidades                                                            */
/* ===================================================================== */

function val(id) { return (document.getElementById(id)?.value || '').trim(); }

function setResultStatus(message, type) {
    const el = document.getElementById('configStatus');
    if (!el) return;
    el.textContent = message;
    el.className = 'text-xs ' + (
        type === 'error' ? 'text-red-600 font-semibold'
        : type === 'success' ? 'text-emerald-600 font-semibold'
        : 'text-slate-500'
    );
}

function setBadge(state, label) {
    const badge = document.getElementById('connBadge');
    if (!badge) return;
    const cls = state === 'ok' ? 'badge-success'
        : state === 'off' ? 'badge-warning'
        : 'badge-neutral';
    badge.className = `badge ${cls}`;
    badge.innerHTML = `<i data-lucide="${state === 'ok' ? 'plug-zap' : 'plug'}" class="w-3.5 h-3.5"></i> ${label}`;
    UI.refreshIcons();
}

/* ===================================================================== */
/* Configuración de la conexión                                          */
/* ===================================================================== */

window.loadConfig = async function () {
    const data = await api.get('/ai/llm/config');
    if (!data || data.error) {
        setResultStatus(data?.error || 'No se pudo cargar la configuración.', 'error');
        setBadge('err', 'Sin verificar');
        return;
    }

    document.getElementById('llmBaseUrl').value = data.base_url || '';
    document.getElementById('llmModel').value = data.model || '';
    document.getElementById('llmEnabled').checked = !!data.enabled;
    document.getElementById('llmApiKey').value = '';
    detectProvider(data.base_url);

    const hint = document.getElementById('keyHint');
    hint.textContent = data.api_key_set
        ? `Clave actual: ${data.api_key_masked || '••••'} (guardada cifrada)`
        : 'Clave actual: sin registrar.';

    const updated = data.updated_at ? ` Última actualización: ${data.updated_at.replace('T', ' ')} UTC.` : '';
    if (data.enabled && data.api_key_set) {
        setBadge('ok', 'Asistente habilitado');
        setResultStatus('Conexión configurada. Puede probarla o revisar una tesis.' + updated, 'success');
    } else if (data.api_key_set) {
        setBadge('off', 'Configurado, deshabilitado');
        setResultStatus('Hay una clave guardada pero el asistente está deshabilitado.' + updated, '');
    } else {
        setBadge('off', 'Sin configurar');
        setResultStatus('Registre la URL base, el modelo y la API key para activar el asistente.' + updated, '');
    }
};

function detectProvider(baseUrl) {
    const select = document.getElementById('llmProvider');
    const base = (baseUrl || '').replace(/\/+$/, '').toLowerCase();
    let match = 'custom';
    for (const [key, cfg] of Object.entries(PROVIDERS)) {
        if (base === cfg.base.replace(/\/+$/, '').toLowerCase()) { match = key; break; }
    }
    select.value = match;
}

window.applyProviderPreset = function () {
    const key = document.getElementById('llmProvider').value;
    const preset = PROVIDERS[key];
    if (!preset) return;
    document.getElementById('llmBaseUrl').value = preset.base;
    document.getElementById('llmModel').value = preset.model;
    setResultStatus('Plantilla aplicada. Pegue su API key y guarde.', '');
};

window.toggleKeyVisibility = function () {
    const input = document.getElementById('llmApiKey');
    input.type = input.type === 'password' ? 'text' : 'password';
};

window.saveConfig = async function () {
    const btn = document.getElementById('saveBtn');
    const body = {
        base_url: val('llmBaseUrl'),
        model: val('llmModel'),
        api_key: val('llmApiKey'),
        enabled: document.getElementById('llmEnabled').checked,
    };

    if (!body.base_url) { UI.notify('Indique la URL base del proveedor.', 'warning'); return; }
    if (!body.model) { UI.notify('Indique el modelo a utilizar.', 'warning'); return; }
    if (body.enabled && !body.api_key) {
        // Sin key en el formulario puede seguir existiendo una guardada.
        const current = await api.get('/ai/llm/config');
        if (!current?.api_key_set) {
            UI.notify('Registre la API key antes de habilitar el asistente.', 'warning');
            return;
        }
    }

    UI.setLoading(btn, true, 'Guardando…');
    try {
        const res = await api.put('/ai/llm/config', body);
        if (!res || res.error) {
            setResultStatus(res?.error || 'No se pudo guardar.', 'error');
            UI.notify(res?.error || 'No se pudo guardar la configuración.', 'error');
            return;
        }
        document.getElementById('llmApiKey').value = '';
        UI.notify('Configuración guardada.', 'success');
        await loadConfig();
    } finally {
        UI.setLoading(btn, false);
    }
};

window.testConnection = async function () {
    const btn = document.getElementById('testBtn');
    UI.setLoading(btn, true, 'Probando…');
    setResultStatus('Contactando al proveedor…', '');
    try {
        const res = await api.post('/ai/llm/test', {});
        if (!res || res.error) {
            setResultStatus(res?.error || 'La prueba falló.', 'error');
            UI.notify(res?.error || 'La conexión falló.', 'error', 7000);
            setBadge('err', 'Conexión fallida');
            return;
        }
        setResultStatus(`Conexión exitosa con ${res.model} (${res.latency_ms} ms).`, 'success');
        UI.notify('Conexión con el proveedor IA verificada.', 'success');
        setBadge('ok', 'Conectado');
    } finally {
        UI.setLoading(btn, false);
    }
};

/* ===================================================================== */
/* Lista de tesis para revisar                                           */
/* ===================================================================== */

async function loadTheses() {
    const select = document.getElementById('thesisSelect');
    const list = await api.get('/theses/');
    if (!Array.isArray(list) || list.error) {
        select.innerHTML = '<option value="">— No se pudieron cargar las tesis —</option>';
        return;
    }
    if (!list.length) {
        select.innerHTML = '<option value="">— No hay tesis registradas —</option>';
        return;
    }
    select.innerHTML = list.map(t => {
        const code = t.expediente_code || t.cut_code || `#${t.id}`;
        const label = `${code} — ${t.title || 'Sin título'} (${t.author || 'Sin autor'})`;
        return `<option value="${t.id}">${UI.escapeHTML(label)}</option>`;
    }).join('');
}

/* ===================================================================== */
/* Revisión con el asistente                                             */
/* ===================================================================== */

window.runReview = async function () {
    const thesisId = document.getElementById('thesisSelect').value;
    if (!thesisId) { UI.notify('Seleccione una tesis para revisar.', 'warning'); return; }

    const btn = document.getElementById('reviewBtn');
    const box = document.getElementById('reviewResult');
    const instructions = val('reviewInstructions');

    UI.setLoading(btn, true, 'Revisando… (puede tardar hasta 2 min)');
    document.getElementById('reviewHint').textContent = 'Leyendo el documento y consultando al modelo externo…';
    box.classList.remove('hidden');
    box.innerHTML = `
        <div class="flex items-center gap-3 text-sm text-slate-500 py-6 justify-center">
            <i data-lucide="loader-circle" class="w-5 h-5 animate-spin text-indigo-600"></i>
            El asistente está leyendo la tesis y elaborando el dictamen…
        </div>`;
    UI.refreshIcons();

    try {
        const res = await api.post(`/ai/llm-review/${thesisId}`, { instructions });
        if (!res || res.error) {
            box.innerHTML = `
                <div class="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <strong>No se pudo generar la revisión:</strong> ${UI.escapeHTML(res?.error || 'error desconocido')}
                </div>`;
            UI.notify(res?.error || 'La revisión falló.', 'error', 7000);
            return;
        }
        renderReview(box, res);
        UI.notify('Revisión generada por el asistente IA.', 'success');
    } finally {
        UI.setLoading(btn, false);
        document.getElementById('reviewHint').textContent =
            'Extracción del PDF/Word + análisis del sistema + dictamen del modelo externo.';
    }
};

/* ── Render del resultado ───────────────────────────────────────────── */

function listBlock(title, icon, items, tone) {
    if (!Array.isArray(items) || !items.length) return '';
    const color = tone === 'good' ? 'text-emerald-700'
        : tone === 'bad' ? 'text-red-700' : 'text-slate-700';
    const bullets = items.map(i => `<li class="text-sm ${color} leading-relaxed">${UI.escapeHTML(String(i))}</li>`).join('');
    return `
        <div>
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                <i data-lucide="${icon}" class="w-3.5 h-3.5"></i> ${title}
            </h4>
            <ul class="space-y-1 list-disc list-inside">${bullets}</ul>
        </div>`;
}

function verdictBadge(verdict) {
    const v = (verdict || '').toUpperCase();
    const cls = v.includes('APROB') && !v.includes('OBSERV')
        ? 'bg-emerald-100 text-emerald-700'
        : v.includes('RECHAZ') ? 'bg-red-100 text-red-700'
        : v.includes('OBSERV') ? 'bg-amber-100 text-amber-700'
        : 'bg-slate-100 text-slate-600';
    return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-black ${cls}">
                ${UI.escapeHTML(verdict || 'Sin veredicto')}
            </span>`;
}

function renderReview(box, res) {
    const a = res.assistant || {};
    const localWarnings = Array.isArray(res.warnings) ? res.warnings : [];
    const usage = res.usage || {};

    const localHtml = `
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <i data-lucide="cpu" class="w-3.5 h-3.5"></i> Análisis local del sistema
            </h4>
            <div class="flex flex-wrap gap-2 text-xs">
                <span class="badge badge-neutral">Caracteres: ${(res.extraction?.characters ?? 0).toLocaleString()}</span>
                ${res.similarity ? `<span class="badge ${res.similarity.max_percent >= 40 ? 'badge-danger' : 'badge-neutral'}">
                    Similitud máxima: ${res.similarity.max_percent}% (${UI.escapeHTML(res.similarity.label || '')})</span>` : ''}
                ${res.prediction?.probability != null ? `<span class="badge badge-neutral">
                    Predicción: ${Math.round((res.prediction.probability || 0) * 100)}%</span>` : ''}
                ${res.model ? `<span class="badge badge-primary">Modelo: ${UI.escapeHTML(res.model)}</span>` : ''}
                ${usage.total_tokens ? `<span class="badge badge-neutral">Tokens: ${usage.total_tokens}</span>` : ''}
            </div>
            ${localWarnings.length ? `<ul class="text-xs text-amber-700 space-y-0.5 list-disc list-inside">
                ${localWarnings.map(w => `<li>${UI.escapeHTML(String(w))}</li>`).join('')}</ul>` : ''}
        </div>`;

    const freeText = a.respuesta_no_estructurada
        ? `<div class="whitespace-pre-wrap text-sm text-slate-700">${UI.escapeHTML(a.resumen || '')}</div>`
        : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                ${listBlock('Fortalezas', 'thumbs-up', a.fortalezas, 'good')}
                ${listBlock('Debilidades', 'thumbs-down', a.debilidades, 'bad')}
                ${listBlock('Observaciones', 'eye', a.observaciones)}
                ${listBlock('Sugerencias', 'lightbulb', a.sugerencias)}
                ${listBlock('Preguntas para la defensa', 'help-circle', a.preguntas_para_los_autores)}
            </div>
            ${a.estructura_comentario ? `
                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Estructura y formato</h4>
                    <p class="text-sm text-slate-700 leading-relaxed">${UI.escapeHTML(String(a.estructura_comentario))}</p>
                </div>` : ''}
            ${a.metodologia_comentario ? `
                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Metodología</h4>
                    <p class="text-sm text-slate-700 leading-relaxed">${UI.escapeHTML(String(a.metodologia_comentario))}</p>
                </div>` : ''}
            ${a.riesgo_originalidad ? `
                <div class="flex items-start gap-2 text-sm text-slate-700">
                    <i data-lucide="fingerprint" class="w-4 h-4 mt-0.5 text-indigo-600 shrink-0"></i>
                    <span><strong>Originalidad:</strong> ${UI.escapeHTML(String(a.riesgo_originalidad))}</span>
                </div>` : ''}`;

    box.innerHTML = `
        <div class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-5 space-y-4">
            <div class="flex flex-wrap items-center gap-3 justify-between">
                <div class="flex items-center gap-2 min-w-0">
                    <i data-lucide="sparkles" class="w-5 h-5 text-indigo-600 shrink-0"></i>
                    <span class="text-sm font-bold text-slate-900 truncate">${UI.escapeHTML(res.title || 'Tesis')}</span>
                </div>
                <div class="flex items-center gap-2">
                    ${verdictBadge(a.veredicto_sugerido)}
                    ${a.calificacion_estimada ? `<span class="badge badge-primary">Nota: ${UI.escapeHTML(String(a.calificacion_estimada))}/20</span>` : ''}
                </div>
            </div>

            ${a.resumen ? `
                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Análisis general</h4>
                    <p class="text-sm text-slate-700 leading-relaxed">${UI.escapeHTML(String(a.resumen))}</p>
                </div>` : ''}

            ${freeText}

            ${localHtml}

            <p class="text-[11px] text-slate-400 border-t border-indigo-100 pt-3">
                Generado el ${UI.escapeHTML(res.generated_at || '')} UTC — sugerencia automática para el evaluador;
                no reemplaza el dictamen del jurado.
            </p>
        </div>`;

    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    UI.refreshIcons();
}
