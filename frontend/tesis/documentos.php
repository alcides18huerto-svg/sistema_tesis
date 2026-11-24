<?php
/**
 * documentos.php — Documentos adjuntos de una tesis.
 * Recibe el id del expediente por query string (?id=12) y lista sus archivos
 * con enlaces de vista previa y descarga (el token JWT se inyecta vía proxy).
 */
$page_title = "Documentos de Tesis";
$module_name = "Repositorio de Tesis";

$thesis_id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <div class="flex items-center justify-between gap-3 mb-2">
                <div class="min-w-0">
                    <p class="eyebrow">Repositorio institucional</p>
                    <h1 class="page-title">Documentos del Expediente</h1>
                    <p class="page-subtitle">
                        Archivos oficiales adjuntos a esta tesis. Solo usuarios autenticados pueden descargarlos.
                    </p>
                </div>
                <a href="listado.php" class="btn btn-outline">
                    <i data-lucide="arrow-left" class="w-4 h-4"></i>
                    <span>Volver al listado</span>
                </a>
            </div>

            <?php if (!$thesis_id): ?>
            <div class="alert alert-warning">
                <i data-lucide="alert-triangle" width="16" height="16"></i>
                <div>
                    <p class="font-bold">No se especificó un expediente.</p>
                    <p class="text-xs mt-0.5 text-slate-600">Acceda desde el listado de tesis para ver sus documentos.</p>
                </div>
            </div>
            <?php else: ?>
            <div id="documentosEstado" class="text-center py-8 text-slate-400">
                <p>⏳ Cargando documentos del expediente…</p>
            </div>
            <div id="documentosContenido" style="display:none;">
                <h2 class="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <i data-lucide="file-text" class="w-4 h-4 text-slate-400"></i>
                    Archivos adjuntos (<span id="documentosTotal">0</span>)
                </h2>
                <div id="documentosLista" class="stack-sm"></div>
            </div>
            <?php endif; ?>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/services/documentService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/stageService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/stageService.js') ?: 1; ?>"></script>
<script src="../js/services/thesisService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/thesisService.js') ?: 1; ?>"></script>
<script src="../js/services/userService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/juryService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/reportService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/services/notificationService.js?v=<?php echo @filemtime(__DIR__ . '/../js/services/documentService.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script>
    (async function () {
        const thesisId = <?php echo $thesis_id; ?>;
        const estadoEl = document.getElementById('documentosEstado');
        const contenidoEl = document.getElementById('documentosContenido');
        const listaEl = document.getElementById('documentosLista');
        const totalEl = document.getElementById('documentosTotal');

        async function cargar() {
            if (!thesisId) return;
            // Esc obligatorio antes de interpolar datos del backend en innerHTML.
            const esc = (v) => (window.UI && typeof window.UI.escapeHTML === 'function')
                ? window.UI.escapeHTML(String(v ?? ''))
                : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            try {
                const thesis = await window.api.get('/theses/' + thesisId);
                if (thesis && thesis.error) throw new Error(thesis.error);
                const docs = Array.isArray(thesis && thesis.documents) ? thesis.documents : [];
                totalEl.textContent = docs.length;

                if (!docs.length) {
                    listaEl.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Sin documentos adjuntos en este expediente.</p>';
                } else {
                    const token = await window.getApiToken();
                    listaEl.innerHTML = docs.map(function (d) {
                        const ext = ((d.extension || (d.file_name || '').split('.').pop() || 'pdf')).toLowerCase();
                        const icon = { pdf: '📕', doc: '📘', docx: '📘', zip: '🗂️' }[ext] || '📄';
                        const safeId = encodeURIComponent(String(d.id ?? ''));
                        const fileUrl = '../proxy.php?path=/api/documents/file/' + safeId + (token ? '&download=0' : '');
                        const downUrl = '../proxy.php?path=/api/documents/file/' + safeId + '?download=1';
                        return `
                        <div class="list-item">
                            <div class="min-w-0 flex items-center gap-3">
                                <span class="text-lg">${icon}</span>
                                <div class="min-w-0">
                                    <p class="text-xs font-semibold text-slate-700 truncate" title="${esc(d.file_name || '')}">${esc(d.file_name || 'Documento')}</p>
                                    <p class="text-[10px] text-slate-400">${esc(d.type || 'Documento')} · ${esc(ext.toUpperCase())}</p>
                                </div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <a href="${downUrl}" class="btn btn-outline btn-sm" target="_blank" rel="noopener">
                                    <i data-lucide="download" class="w-3 h-3"></i><span>Descargar</span>
                                </a>
                                <a href="${fileUrl}" class="btn btn-primary btn-sm" target="_blank" rel="noopener">
                                    <i data-lucide="eye" class="w-3 h-3"></i><span>Ver</span>
                                </a>
                            </div>
                        </div>`;
                    }).join('');
                    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') lucide.createIcons();
                }
                estadoEl.style.display = 'none';
                contenidoEl.style.display = 'block';
            } catch (e) {
                estadoEl.innerHTML = '<p class="text-red-600">No se pudieron cargar los documentos: ' + esc(e.message || 'error') + '</p>';
            }
        }

        if (typeof window.api !== 'undefined') {
            cargar();
        } else {
            document.addEventListener('DOMContentLoaded', cargar);
        }
    })();
</script>
