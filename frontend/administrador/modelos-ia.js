/**
 * modelos-ia.js — Gestión de Modelos de IA y Estructuras de Tesis
 * Sistema de Tesis UNHEVAL — Panel Administrativo
 */

let selectedStructureFiles = [];
let currentCsvContent = null;

document.addEventListener('DOMContentLoaded', () => {
    initDropzone();
    initCsvInput();
    loadAllAiData();

    // Ejecuta una primera simulación tras cargar
    setTimeout(runSimulation, 600);
});

/* ===================================================================== */
/* Pestañas                                                              */
/* ===================================================================== */

window.switchTab = function(tabId) {
    const tabs = ['structuresTab', 'trainingTab', 'simulatorTab'];
    const btns = {
        'structuresTab': 'tabBtnStructures',
        'trainingTab': 'tabBtnTraining',
        'simulatorTab': 'tabBtnSimulator'
    };

    tabs.forEach(t => {
        const pane = document.getElementById(t);
        const btn = document.getElementById(btns[t]);
        if (!pane || !btn) return;

        const active = t === tabId;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');

        if (active) {
            pane.classList.remove('hidden');
            btn.classList.add('border-indigo-600', 'text-indigo-600', 'font-bold');
            btn.classList.remove('border-transparent', 'text-slate-500', 'font-semibold');
        } else {
            pane.classList.add('hidden');
            btn.classList.remove('border-indigo-600', 'text-indigo-600', 'font-bold');
            btn.classList.add('border-transparent', 'text-slate-500', 'font-semibold');
        }
    });

    UI.refreshIcons();
};

/* ===================================================================== */
/* Carga de Datos y Estado del Modelo                                    */
/* ===================================================================== */

window.loadAllAiData = async function() {
    const refreshBtn = document.getElementById('refreshAllBtn');
    if (refreshBtn) UI.setLoading(refreshBtn, true, 'Actualizando…');

    try {
        const [infoRes, structuresRes] = await Promise.all([
            api.get('/ai/model/info'),
            api.get('/ai/structures')
        ]);

        if (infoRes && !infoRes.error) {
            renderModelInfo(infoRes);
        } else {
            console.warn('[IA] Error al obtener info del modelo:', infoRes);
        }

        if (structuresRes && !structuresRes.error) {
            renderStructuresTable(structuresRes.structures || []);
        } else {
            renderStructuresTable([]);
        }

    } catch (err) {
        console.error('[IA] Error general en loadAllAiData:', err);
        UI.notify('Error al sincronizar con el servidor de IA.', 'error');
    } finally {
        if (refreshBtn) UI.setLoading(refreshBtn, false);
        UI.refreshIcons();
    }
};

function renderModelInfo(data) {
    const model = data.model || {};
    const corpus = data.corpus || {};
    const isSynthetic = model.source === 'sintetico';

    // 1. KPI Estado
    const statusEl = document.getElementById('kpiModelStatus');
    const sourceEl = document.getElementById('kpiModelSource');
    if (statusEl) {
        statusEl.textContent = isSynthetic ? 'Modo Demostración' : 'Modelo Calibrado';
        statusEl.className = `text-base font-bold truncate ${isSynthetic ? 'text-amber-600' : 'text-emerald-700'}`;
    }
    if (sourceEl) {
        const sourceMap = {
            'sintetico': 'Datos de demostración iniciales',
            'dataset_subido': 'Entrenado con dataset subido',
            'historico_sistema': 'Entrenado con datos históricos BD'
        };
        sourceEl.textContent = sourceMap[model.source] || model.source || 'Estándar';
    }

    // 2. KPI Accuracy
    const accEl = document.getElementById('kpiAccuracy');
    const accHintEl = document.getElementById('kpiAccuracyHint');
    if (accEl) {
        if (model.accuracy !== null && model.accuracy !== undefined) {
            accEl.textContent = (model.accuracy * 100).toFixed(1) + '%';
        } else {
            accEl.textContent = 'Demostración';
        }
    }
    if (accHintEl) {
        accHintEl.textContent = model.model || 'RandomForestClassifier';
    }

    // 3. KPI Muestras
    const samplesEl = document.getElementById('kpiSamples');
    if (samplesEl) {
        samplesEl.textContent = model.samples ?? '0';
    }

    // 4. KPI Estructuras
    const structsEl = document.getElementById('kpiStructures');
    const corpusHintEl = document.getElementById('kpiCorpusHint');
    if (structsEl) {
        structsEl.textContent = data.structures_count ?? '0';
    }
    if (corpusHintEl) {
        corpusHintEl.textContent = `${corpus.entries ?? 0} documentos en corpus total`;
    }

    // Tab badge
    const badgeStructs = document.getElementById('tabBadgeStructures');
    if (badgeStructs) {
        badgeStructs.textContent = data.structures_count ?? '0';
    }

    // Tesis con dictamen disponibles en la BD
    const histCountEl = document.getElementById('histTesisCount');
    const histStatusText = document.getElementById('histStatusText');
    const trainHistBtn = document.getElementById('trainHistoricalBtn');
    const histCount = data.historical_samples_available ?? 0;

    if (histCountEl) histCountEl.textContent = `${histCount} tesis registradas`;
    if (histStatusText) {
        if (histCount >= 4) {
            histStatusText.textContent = 'Datos históricos suficientes para reentrenar.';
            histStatusText.className = 'text-xs text-emerald-600 font-semibold';
            if (trainHistBtn) trainHistBtn.disabled = false;
        } else {
            histStatusText.textContent = `Se requieren 4 tesis con dictamen (actual: ${histCount}).`;
            histStatusText.className = 'text-xs text-amber-600';
            // No deshabilitamos estrictamente por si el endpoint tiene más lógica
        }
    }

    // Parámetros detallados
    const algoEl = document.getElementById('detailModelAlgo');
    const estEl = document.getElementById('detailEstimators');
    const trainedAtEl = document.getElementById('detailTrainedAt');
    const persistedEl = document.getElementById('detailPersisted');

    if (algoEl) algoEl.textContent = model.model || 'RandomForestClassifier';
    if (estEl) estEl.textContent = `${model.n_estimators || 20} árboles (n_estimators)`;
    if (trainedAtEl) {
        if (model.trained_at) {
            const dt = new Date(model.trained_at);
            trainedAtEl.textContent = dt.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
        } else {
            trainedAtEl.textContent = 'Sin calibración previa';
        }
    }
    if (persistedEl) {
        persistedEl.textContent = model.persisted ? 'Guardado en disco (model.joblib)' : 'En memoria temporal';
        persistedEl.className = `font-bold text-sm ${model.persisted ? 'text-emerald-700' : 'text-slate-600'}`;
    }
}

/* ===================================================================== */
/* Subida y Gestión de Estructuras (Corpus NLP)                          */
/* ===================================================================== */

function initDropzone() {
    const dropzone = document.getElementById('structuresDropzone');
    const fileInput = document.getElementById('structureFileInput');
    if (!dropzone || !fileInput) return;

    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('border-indigo-500', 'bg-indigo-50/60');
    });

    dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dropzone.classList.remove('border-indigo-500', 'bg-indigo-50/60');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('border-indigo-500', 'bg-indigo-50/60');
        if (e.dataTransfer && e.dataTransfer.files) {
            handleFilesSelected(Array.from(e.dataTransfer.files));
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files) {
            handleFilesSelected(Array.from(fileInput.files));
        }
    });
}

function handleFilesSelected(newFiles) {
    const validExts = ['pdf', 'docx', 'doc'];
    const filtered = newFiles.filter(f => {
        const ext = f.name.split('.').pop().toLowerCase();
        return validExts.includes(ext);
    });

    if (filtered.length === 0) {
        UI.notify('Seleccione archivos válidos en formato PDF o Word (DOCX).', 'warning');
        return;
    }

    selectedStructureFiles = [...selectedStructureFiles, ...filtered];
    renderSelectedFilesList();
}

function renderSelectedFilesList() {
    const container = document.getElementById('selectedFilesContainer');
    const listEl = document.getElementById('selectedFilesList');
    if (!container || !listEl) return;

    if (selectedStructureFiles.length === 0) {
        container.classList.add('hidden');
        listEl.innerHTML = '';
        return;
    }

    container.classList.remove('hidden');
    listEl.innerHTML = selectedStructureFiles.map((file, idx) => {
        const kb = (file.size / 1024).toFixed(1);
        const isDocx = file.name.endsWith('.docx') || file.name.endsWith('.doc');
        return `
        <li class="flex items-center justify-between py-2 px-1 text-xs text-slate-700">
            <div class="flex items-center gap-2 min-w-0">
                <i data-lucide="${isDocx ? 'file-text' : 'file'}" class="w-4 h-4 ${isDocx ? 'text-blue-500' : 'text-red-500'} shrink-0"></i>
                <span class="font-medium truncate max-w-sm sm:max-w-md">${UI.escapeHTML(file.name)}</span>
                <span class="text-slate-400 font-mono text-[11px] shrink-0">(${kb} KB)</span>
            </div>
            <button type="button" class="text-slate-400 hover:text-red-600 p-1" onclick="removeSelectedFile(${idx})" title="Quitar archivo">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
        </li>`;
    }).join('');

    UI.refreshIcons();
}

window.removeSelectedFile = function(index) {
    selectedStructureFiles.splice(index, 1);
    renderSelectedFilesList();
};

window.clearSelectedFiles = function() {
    selectedStructureFiles = [];
    const fileInput = document.getElementById('structureFileInput');
    if (fileInput) fileInput.value = '';
    renderSelectedFilesList();
};

window.submitStructureFiles = async function() {
    if (selectedStructureFiles.length === 0) {
        UI.notify('No hay archivos seleccionados para subir.', 'warning');
        return;
    }

    const btn = document.getElementById('uploadStructuresBtn');
    const progressBox = document.getElementById('uploadProgressContainer');
    const progressBar = document.getElementById('uploadProgressBar');
    const progressText = document.getElementById('uploadProgressText');
    const progressPct = document.getElementById('uploadProgressPct');
    const feedbackBox = document.getElementById('uploadFeedbackContainer');

    if (btn) UI.setLoading(btn, true, 'Extrayendo texto y procesando…');
    if (progressBox) progressBox.classList.remove('hidden');
    if (feedbackBox) feedbackBox.classList.add('hidden');

    let currentPct = 25;
    const interval = setInterval(() => {
        if (currentPct < 85) {
            currentPct += 15;
            if (progressBar) progressBar.style.width = currentPct + '%';
            if (progressPct) progressPct.textContent = currentPct + '%';
        }
    }, 400);

    const formData = new FormData();
    selectedStructureFiles.forEach(file => {
        formData.append('files', file);
    });

    try {
        const response = await api.request('/ai/train/structures', {
            method: 'POST',
            body: formData
        });

        clearInterval(interval);
        if (progressBar) progressBar.style.width = '100%';
        if (progressPct) progressPct.textContent = '100%';

        if (response && response.added && response.added.length > 0) {
            UI.notify(`Se indexaron ${response.added.length} documento(s) con éxito en el corpus.`, 'success');
            clearSelectedFiles();

            if (feedbackBox) {
                feedbackBox.classList.remove('hidden');
                const addedHtml = response.added.map(a => `
                    <li class="text-xs text-emerald-800 flex items-center gap-1.5">
                        <i data-lucide="check-circle" class="w-3.5 h-3.5 text-emerald-600"></i>
                        <span><strong>${UI.escapeHTML(a.name)}</strong>: ${a.characters.toLocaleString()} caracteres analizados.</span>
                    </li>`).join('');

                const skippedHtml = (response.skipped || []).map(s => `
                    <li class="text-xs text-amber-800 flex items-center gap-1.5">
                        <i data-lucide="alert-triangle" class="w-3.5 h-3.5 text-amber-600"></i>
                        <span><strong>${UI.escapeHTML(s.name)}</strong>: ${UI.escapeHTML(s.reason)}</span>
                    </li>`).join('');

                feedbackBox.innerHTML = `
                    <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                        <p class="text-xs font-bold text-emerald-900">${UI.escapeHTML(response.message)}</p>
                        <ul class="space-y-1">${addedHtml}${skippedHtml}</ul>
                    </div>`;
            }
            loadAllAiData();
        } else {
            throw new Error((response && response.error) || 'No se pudieron extraer textos útiles de los archivos.');
        }

    } catch (err) {
        clearInterval(interval);
        console.error('[IA Upload] Error:', err);
        UI.notify(err.message || 'Error al procesar las estructuras.', 'error');
        if (feedbackBox) {
            feedbackBox.classList.remove('hidden');
            feedbackBox.innerHTML = `
                <div class="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                    <p class="font-bold">Error en la carga:</p>
                    <p>${UI.escapeHTML(err.message)}</p>
                </div>`;
        }
    } finally {
        if (btn) UI.setLoading(btn, false);
        setTimeout(() => {
            if (progressBox) progressBox.classList.add('hidden');
            if (progressBar) progressBar.style.width = '0%';
        }, 1500);
        UI.refreshIcons();
    }
};

function renderStructuresTable(structures) {
    const tbody = document.getElementById('structuresTableBody');
    const badge = document.getElementById('structuresCountBadge');
    if (!tbody) return;

    if (badge) badge.textContent = `${structures.length} registradas`;

    if (structures.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="py-8 text-center text-slate-400 text-xs">
                    <div class="flex flex-col items-center justify-center gap-1">
                        <i data-lucide="inbox" class="w-6 h-6 text-slate-300"></i>
                        <p class="font-semibold text-slate-500">No hay documentos de estructura registrados</p>
                        <p class="text-[11px] text-slate-400">Suba plantillas arriba para alimentar el corpus de validación.</p>
                    </div>
                </td>
            </tr>`;
        UI.refreshIcons();
        return;
    }

    tbody.innerHTML = structures.map(doc => {
        let dateStr = '—';
        if (doc.updated_at) {
            const dt = new Date(doc.updated_at);
            dateStr = dt.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
        }
        return `
        <tr class="hover:bg-slate-50/70 transition">
            <td class="py-3 px-4 font-semibold text-slate-900 flex items-center gap-2">
                <i data-lucide="file-check-2" class="w-4 h-4 text-indigo-600 shrink-0"></i>
                <span class="truncate max-w-xs" title="${UI.escapeAttr(doc.title)}">${UI.escapeHTML(doc.title)}</span>
            </td>
            <td class="py-3 px-4 text-slate-600 font-mono text-xs">
                ${(doc.characters || 0).toLocaleString()} chars
            </td>
            <td class="py-3 px-4 text-slate-500 text-xs">
                ${UI.escapeHTML(dateStr)}
            </td>
            <td class="py-3 px-4 text-slate-500 text-xs">
                <span class="truncate block max-w-xs text-slate-400 italic font-sans" title="${UI.escapeAttr(doc.preview || '')}">
                    "${UI.escapeHTML(doc.preview || 'Sin vista previa')}"
                </span>
            </td>
            <td class="py-3 px-4 text-right">
                <button type="button" class="btn btn-outline btn-sm text-red-600 border-red-200 hover:bg-red-50 p-1.5"
                        onclick="deleteStructureDoc('${UI.escapeAttr(doc.id)}', '${UI.escapeAttr(doc.title)}')"
                        title="Eliminar estructura del corpus">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            </td>
        </tr>`;
    }).join('');

    UI.refreshIcons();
}

window.deleteStructureDoc = async function(docId, title) {
    if (!confirm(`¿Desea eliminar la estructura "${title}" del corpus de IA?`)) {
        return;
    }

    try {
        const res = await api.request(`/ai/structures/${encodeURIComponent(docId)}`, {
            method: 'DELETE'
        });

        if (res && !res.error) {
            UI.notify('Documento de estructura eliminado del corpus.', 'success');
            loadAllAiData();
        } else {
            throw new Error(res?.error || 'No se pudo eliminar el documento.');
        }
    } catch (e) {
        console.error('[IA Delete] Error:', e);
        UI.notify(e.message || 'Error al eliminar el documento de estructura.', 'error');
    }
};

/* ===================================================================== */
/* Entrenamiento de Modelos (Histórico / CSV / Reset)                   */
/* ===================================================================== */

window.trainWithHistorical = async function() {
    const btn = document.getElementById('trainHistoricalBtn');
    if (btn) UI.setLoading(btn, true, 'Entrenando modelo con BD…');

    try {
        const res = await api.post('/ai/train/historical', {});
        if (res && res.model) {
            const acc = res.model.accuracy !== null ? (res.model.accuracy * 100).toFixed(1) + '%' : 'Calculado';
            UI.notify(`¡Modelo entrenado exitosamente con datos del sistema! Precisión: ${acc} (${res.model.samples} muestras).`, 'success');
            loadAllAiData();
        } else {
            throw new Error(res?.error || 'No se pudo completar el entrenamiento histórico.');
        }
    } catch (err) {
        console.error('[Train Historical] Error:', err);
        UI.notify(err.message || 'Error al entrenar con el histórico.', 'error');
    } finally {
        if (btn) UI.setLoading(btn, false);
    }
};

function initCsvInput() {
    const input = document.getElementById('csvDatasetFile');
    const previewBox = document.getElementById('csvPreviewBox');
    if (!input || !previewBox) return;

    input.addEventListener('change', () => {
        const file = input.files?.[0];
        if (!file) {
            currentCsvContent = null;
            previewBox.classList.add('hidden');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target.result || '';
            currentCsvContent = text;
            const lines = text.trim().split('\n');
            const rowCount = Math.max(0, lines.length - 1);
            previewBox.classList.remove('hidden');
            previewBox.innerHTML = `
                <div class="flex items-center justify-between">
                    <span><strong>${UI.escapeHTML(file.name)}</strong> detectado</span>
                    <span class="badge badge-success text-[10px]">${rowCount} filas encontradas</span>
                </div>
                <p class="text-[11px] text-slate-400 mt-1 truncate">Encabezado: ${UI.escapeHTML(lines[0] || '')}</p>`;
        };
        reader.readAsText(file);
    });
}

window.downloadCsvTemplate = function() {
    const header = 'num_observations,days_elapsed,area_id,approved\n';
    const sampleRows = [
        '0,5,1,1',
        '1,7,1,1',
        '0,6,2,1',
        '2,10,2,1',
        '4,14,1,0',
        '5,15,3,0',
        '1,8,3,1',
        '0,4,4,1',
        '3,12,4,0',
        '6,15,2,0',
        '2,9,1,1',
        '5,16,2,0'
    ].join('\n');

    const csvContent = header + sampleRows + '\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'dataset_entrenamiento_unheval_ejemplo.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    UI.notify('Plantilla CSV descargada.', 'info');
};

window.trainWithCsv = async function() {
    if (!currentCsvContent) {
        UI.notify('Por favor seleccione un archivo CSV con el dataset de entrenamiento.', 'warning');
        return;
    }

    const btn = document.getElementById('trainCsvBtn');
    if (btn) UI.setLoading(btn, true, 'Entrenando Random Forest…');

    try {
        const res = await api.post('/ai/train', { csv: currentCsvContent });
        if (res && res.model) {
            const acc = res.model.accuracy !== null ? (res.model.accuracy * 100).toFixed(1) + '%' : 'Calculado';
            UI.notify(`¡Modelo reentrenado con éxito! Precisión lograda: ${acc} (${res.model.samples} muestras).`, 'success');
            loadAllAiData();
        } else {
            throw new Error(res?.error || 'Error al procesar el dataset CSV.');
        }
    } catch (e) {
        console.error('[Train CSV] Error:', e);
        UI.notify(e.message || 'Error en el entrenamiento del modelo.', 'error');
    } finally {
        if (btn) UI.setLoading(btn, false);
    }
};

window.confirmResetModel = async function() {
    if (!confirm('¿Confirma que desea restablecer el modelo de Machine Learning a sus valores sintéticos iniciales? Los datos entrenados en disco se descartarán.')) {
        return;
    }

    try {
        const res = await api.post('/ai/model/reset', {});
        if (res && !res.error) {
            UI.notify('Modelo restablecido a estado de demostración (sintético).', 'info');
            loadAllAiData();
        } else {
            throw new Error(res?.error || 'No se pudo restablecer el modelo.');
        }
    } catch (err) {
        console.error('[Model Reset] Error:', err);
        UI.notify(err.message || 'Error al restablecer el modelo.', 'error');
    }
};

/* ===================================================================== */
/* Simulador Predictivo en Vivo                                         */
/* ===================================================================== */

window.runSimulation = async function() {
    const numObs = parseInt(document.getElementById('simObs')?.value ?? 2);
    const days = parseInt(document.getElementById('simDays')?.value ?? 8);
    const areaId = parseInt(document.getElementById('simArea')?.value ?? 1);

    const scoreEl = document.getElementById('simScoreText');
    const badgeEl = document.getElementById('simBadge');
    const expEl = document.getElementById('simExplanation');

    try {
        const res = await api.post('/ai/predict', {
            num_observations: numObs,
            days_elapsed: days,
            area_id: areaId
        });

        if (res && res.probability_approval !== undefined) {
            const prob = res.probability_approval;
            const isApproved = res.prediction === 'PROBABLE_APROBACION';

            if (scoreEl) {
                scoreEl.textContent = `${prob.toFixed(1)}%`;
                scoreEl.style.color = isApproved ? '#059669' : '#d97706';
            }

            if (badgeEl) {
                badgeEl.textContent = isApproved ? 'Probable Aprobación' : 'Riesgo de Observación';
                badgeEl.className = `badge text-xs px-3 py-1 font-bold ${isApproved ? 'badge-success' : 'badge-warning'}`;
            }

            if (expEl) {
                expEl.textContent = isApproved
                    ? `El modelo estima favorable el dictamen considerando solo ${numObs} observaciones en ${days} días transcurridos.`
                    : `El modelo alerta riesgo debido a la acumulación de ${numObs} observaciones y el avance temporal (${days} días).`;
            }
        }
    } catch (e) {
        console.warn('[Simulator] Error:', e);
        if (scoreEl) scoreEl.textContent = 'Err';
    }
};
