<?php
$page_title = "Flujo de Etapas — Secretaría"; $module_name = "Portal Secretaría";
include '../includes/header.php'; include '../includes/sidebar.php';
?>
<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
<?php include '../includes/navbar.php'; ?>
<main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
<div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
<section class="card card-pad stack-sm"><p class="eyebrow">Secretaría</p><h1 class="page-title">Expedientes y visto bueno</h1>
<p class="page-subtitle">Controle el avance de todos los expedientes en sus tres etapas y acceda al flujo individual.</p></section>

<!-- Control por etapa (todos los expedientes) -->
<div id="controlEtapasSecretaria"></div>

<section class="card card-pad stack-sm"><label class="label" for="thesisSelect">Expediente (flujo individual)</label><select id="thesisSelect" class="select"></select></section>
<div id="stageFlowRoot"></div></div>
</main></div>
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
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/expediente-ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/expediente-ui.js') ?: 1; ?>"></script>
<script src="../js/stage-documents.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-documents.js') ?: 1; ?>"></script>
<script src="../js/stage-flow.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-flow.js') ?: 1; ?>"></script>
<script src="../js/control-etapas-secretaria.js?v=<?php echo @filemtime(__DIR__ . '/../js/control-etapas-secretaria.js') ?: 1; ?>"></script>
<script src="../js/secretaria-resumen.js?v=<?php echo @filemtime(__DIR__ . '/../js/secretaria-resumen.js') ?: 1; ?>"></script>
<script>
(function(){
  const root=document.getElementById('stageFlowRoot'), sel=document.getElementById('thesisSelect');
  let thesisId=null;
  async function loadList(){
    const rows = await api.get('/stages/secretaria/expedientes');
    if (!Array.isArray(rows)) { UI.emptyState(root,'alert-circle','No se pudo cargar', rows?.error || 'Error de conexión.'); return; }
    sel.innerHTML = rows.map(r => `<option value="${r.thesis.id}">${UI.escapeHTML(r.thesis.expediente_code||r.thesis.cut_code||('EXP-'+r.thesis.id))} — ${UI.escapeHTML(r.thesis.title)}</option>`).join('');
    if (rows.length) { thesisId = rows[0].thesis.id; await loadFlow(); }
    else UI.emptyState(root,'inbox','Sin expedientes','No hay tesis registradas.');
  }
  async function loadFlow(){
    if (!thesisId) return;
    const flow = await api.get(`/stages/thesis/${thesisId}/flow`);
    if (flow?.error) { UI.emptyState(root,'alert-circle','No se pudo cargar el flujo', flow.error); return; }
    StageFlow.render(root, flow, 'SECRETARIA');
  }
  sel.addEventListener('change',()=>{ thesisId=+sel.value; loadFlow(); });
  StageFlow.bind(root,()=>thesisId,'SECRETARIA',loadFlow); loadList();
})();
</script>
