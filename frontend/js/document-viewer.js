/**
 * Visor de Documentos (UNHEVAL)
 * ---------------------------------
 * Muestra el CONTENIDO real del documento adjunto a una tesis, sin importar
 * el formato subido:
 *   - PDF            -> se incrusta en un <iframe>.
 *   - Word (.docx)   -> se extrae el texto del XML interno y se muestra formateado.
 *   - Word (.doc)    -> no es previsualizable; se ofrece descarga.
 *   - Otros Office   -> no es previsualizable; se ofrece descarga.
 *   - Carpeta (.zip) -> se lista el contenido (archivos incluidos) desde el backend.
 *
 * Depende de: js/api.js (API_BASE_URL, getStoredSession)
 */

/**
 * Rellena un contenedor con la visualización del contenido del documento.
 * @param {HTMLElement} container  Elemento donde se renderiza la vista previa.
 * @param {object} doc             Documento proveniente del backend
 *                                 ({ id, file_name, extension, is_office, is_folder }).
 */
async function renderDocumentContent(container, doc) {
    if (!container || !doc) return;

    container.innerHTML = feedbackHtml('⏳', 'Cargando contenido del documento...', 'Extrayendo la información del archivo.');

    const ext = (doc.extension || getExtensionFromName(doc.file_name)).toLowerCase();

    try {
        if (ext === 'pdf') {
            await renderPdf(container, doc);
        } else if (doc.is_folder || ext === 'zip') {
            await renderFolder(container, doc);
        } else if (ext === 'docx' || ext === 'odt') {
            await renderWord(container, doc, ext);
        } else {
            renderUnsupported(container, doc, ext);
        }
    } catch (e) {
        console.error('[DocumentViewer] Error mostrando documento:', e);
        container.innerHTML = feedbackHtml('⚠️', 'No se pudo previsualizar el documento', e.message || 'Error desconocido.', true);
    }
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */
async function renderPdf(container, doc) {
    const url = await fetchDocumentObjectUrl(doc.id);
    container.classList.add('flex', 'flex-col');
    container.innerHTML = `
        <iframe src="${url}" title="Documento PDF"
                class="w-full flex-1 min-h-[420px] sm:min-h-[550px] bg-white border-0"></iframe>`;
}

/* ------------------------------------------------------------------ */
/* Word / ODT (.docx / .odt) — extrae el texto real del documento      */
/* ------------------------------------------------------------------ */
async function renderWord(container, doc, ext) {
    const blob = await fetchDocumentBlob(doc.id);
    const text = await extractTextFromDocx(blob);

    if (!text || !text.trim()) {
        renderUnsupported(container, doc, ext, 'El documento no contiene texto extraíble.');
        return;
    }

    const paragraphs = text.split(/\n{2,}/).filter(p => p.trim());
    container.innerHTML = `
        <div class="w-full h-full overflow-auto bg-white rounded-lg border-slate-200 p-6 sm:p-8 text-left">
            <p class="text-[11px] uppercase tracking-wider font-bold text-blue-600 mb-4">
                Vista previa de ${escapeHTMLCompat(doc.file_name)}
            </p>
            <div class="prose prose-sm max-w-none text-slate-700 leading-relaxed space-y-3">
                ${paragraphs.map(p => `<p>${escapeHTMLCompat(p)}</p>`).join('')}
            </div>
        </div>`;
}

/* ------------------------------------------------------------------ */
/* Carpeta (.zip) — lista su contenido                                 */
/* ------------------------------------------------------------------ */
async function renderFolder(container, doc) {
    const res = await api.get(`/documents/contents/${doc.id}`);
    if (res.error) throw new Error(res.error);

    const files = res.files || [];
    container.innerHTML = `
        <div class="w-full h-full overflow-auto bg-white rounded-lg border-slate-200 p-6 text-left">
            <p class="text-[11px] uppercase tracking-wider font-bold text-blue-600 mb-1">
                Carpeta: ${escapeHTMLCompat(doc.file_name)}
            </p>
            <p class="text-xs text-slate-500 mb-4">${files.length} archivo(s) incluido(s) en la carpeta de adjuntos.</p>
            <ul class="divide-y divide-slate-100">
                ${files.map(f => `
                    <li class="flex items-center justify-between py-2 gap-3">
                        <span class="flex items-center gap-2 min-w-0">
                            <span class="text-base">${iconForExtension(f.extension)}</span>
                            <span class="text-xs font-medium text-slate-700 truncate">${escapeHTMLCompat(f.name)}</span>
                        </span>
                        <span class="text-[11px] text-slate-400 shrink-0">${formatBytes(f.size)}</span>
                    </li>`).join('')}
            </ul>
        </div>`;
}

/* ------------------------------------------------------------------ */
/* Formatos no previsualizables (.doc, xls, ppt...)                    */
/* ------------------------------------------------------------------ */
function renderUnsupported(container, doc, ext, reason) {
    window.__docFileNames = window.__docFileNames || {};
    window.__docFileNames[doc.id] = doc.file_name || '';
    container.innerHTML = `
        <div class="text-center">
            <div class="w-16 h-16 rounded-2xl bg-white border-slate-200 shadow-sm flex items-center justify-center text-blue-600 mx-auto mb-4">
                <span class="text-3xl">${iconForExtension(ext)}</span>
            </div>
            <h3 class="text-sm font-bold text-slate-800">${escapeHTMLCompat(doc.file_name)}</h3>
            <p class="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                ${reason || `El formato .${escapeHTMLCompat(ext)} no se puede previsualizar en el navegador. Descárguelo para verlo con Word/Office.`}
            </p>
            <button class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold shadow transition-all"
                    onclick="downloadDocument(${doc.id})">
                ⬇️ Descargar documento
            </button>
        </div>`;
}

/* ------------------------------------------------------------------ */
/* Helpers de red                                                      */
/* ------------------------------------------------------------------ */
async function fetchDocumentBlob(documentId) {
    let token = (typeof getCachedToken === 'function') ? getCachedToken() : null;
    if (!token && typeof getApiToken === 'function') token = await getApiToken();
    const response = await fetch(`${API_BASE_URL}/documents/file/${documentId}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!response.ok) throw new Error(`El servidor respondió ${response.status}`);
    return response.blob();
}

async function fetchDocumentObjectUrl(documentId) {
    const blob = await fetchDocumentBlob(documentId);
    return window.URL.createObjectURL(blob);
}

/**
 * Extrae el texto de un .docx / .odt leyendo el XML interno (formato ZIP/OOXML).
 * No requiere dependencias externas.
 */
async function extractTextFromDocx(blob) {
    if (typeof JSZip === 'undefined') {
        throw new Error('Falta la librería JSZip para leer documentos Word.');
    }
    const zip = await JSZip.loadAsync(blob);
    // .docx -> word/document.xml ; .odt -> content.xml
    const entry = zip.file('word/document.xml') || zip.file('content.xml');
    if (!entry) throw new Error('Estructura de documento no reconocida.');

    const xml = await entry.async('string');
    // Reemplazar saltos de párrafo y tabulaciones por marcadores de texto.
    let text = xml
        .replace(/<w:p[ >]/g, '\n<w:p ')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:tab\/>/g, '\t')
        .replace(/<w:br\/>/g, '\n')
        .replace(/<text:p[ >]/g, '\n<text:p ')
        .replace(/<\/text:p>/g, '\n')
        .replace(/<[^>]+>/g, '');

    // Decodificar entidades XML básicas.
    text = text
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

    // Normalizar líneas vacías repetidas.
    return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ------------------------------------------------------------------ */
/* Helpers de formato                                                  */
/* ------------------------------------------------------------------ */
function feedbackHtml(icon, title, desc, isError) {
    return `
        <div class="text-center">
            <div class="text-3xl mb-2">${icon}</div>
            <h3 class="text-sm font-bold ${isError ? 'text-red-600' : 'text-slate-800'}">${escapeHTMLCompat(title)}</h3>
            <p class="text-xs text-slate-500 mt-1">${escapeHTMLCompat(desc || '')}</p>
        </div>`;
}

function getExtensionFromName(name) {
    if (!name || !name.includes('.')) return '';
    return name.split('.').pop().toLowerCase();
}

function iconForExtension(ext) {
    const map = {
        pdf: '📕', doc: '📘', docx: '📘', odt: '📘', rtf: '📘',
        xls: '📗', xlsx: '📗', ods: '📗',
        ppt: '📙', pptx: '📙', odp: '📙',
        zip: '🗂️', png: '🖼️', jpg: '🖼️', jpeg: '🖼️'
    };
    return map[(ext || '').toLowerCase()] || '📄';
}

function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeHTMLCompat(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function escapeAttrCompat(str) {
    return escapeHTMLCompat(str).replace(/'/g, '&#039;');
}
