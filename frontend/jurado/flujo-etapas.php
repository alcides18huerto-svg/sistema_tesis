<?php
$page_title = "Flujo de Etapas — Jurado"; $module_name = "Portal del Jurado";
include '../includes/header.php'; include '../includes/sidebar.php';
?>
<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
<?php include '../includes/navbar.php'; ?>
<main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
<div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
<section class="card card-pad stack-sm"><p class="eyebrow">Jurado evaluador</p><h1 class="page-title">Flujo de tesis asignadas</h1>
<p class="page-subtitle">Cada expediente progresa por 3 etapas de evaluación: <strong>Proyecto → Borrador → Sustentación</strong>.</p>
<label class="label" for="thesisSelect">Tesis asignada</label><select id="thesisSelect" class="select"></select></section>
<div id="stageFlowRoot" class="space-y-6"></div></div>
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
<script src="../js/stage-flow.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-flow.js') ?: 1; ?>"></script>
<script>
(function(){
  const root=document.getElementById('stageFlowRoot'), sel=document.getElementById('thesisSelect');
  let thesisId=null;
  async function loadList(){
    const rows = await api.get('/stages/docente/mis-tesis');
    if (!Array.isArray(rows)) { UI.emptyState(root,'alert-circle','No se pudo cargar', rows?.error || 'Error de conexión.'); return; }
    sel.innerHTML = rows.map(r => `<option value="${r.thesis.id}">${UI.escapeHTML(r.thesis.title)} (${r.progress_percent}%)</option>`).join('');
    if (rows.length) { thesisId = rows[0].thesis.id; await loadFlow(); }
    else UI.emptyState(root,'inbox','Sin tesis asignadas','No tiene tesis asignadas como jurado.');
  }
  async function loadFlow(){
    if (!thesisId) return;
    const flow = await api.get(`/stages/thesis/${thesisId}/flow`);
    if (flow?.error) { UI.emptyState(root,'alert-circle','No se pudo cargar el flujo', flow.error); return; }
    StageFlow.render(root, flow, 'JURADO');
  }
  sel.addEventListener('change',()=>{ thesisId=+sel.value; loadFlow(); });
  StageFlow.bind(root,()=>thesisId,'JURADO',loadFlow); loadList();
})();
</script>
