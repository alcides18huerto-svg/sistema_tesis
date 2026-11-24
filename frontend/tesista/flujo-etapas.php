<?php
$page_title = "Flujo de Etapas"; $module_name = "Portal Tesista";
include '../includes/header.php'; include '../includes/sidebar.php';
?>
<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
<?php include '../includes/navbar.php'; ?>
<main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
<div class="max-w-7xl mx-auto space-y-6 animate-fade-in"><div id="stageFlowRoot"></div></div>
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
<script>
(function(){
  const root=document.getElementById('stageFlowRoot'); let thesisId=null;
  async function load(){
    const flow = await api.get('/stages/my/flow');
    if (!flow || flow.error || !flow.thesis) { UI.emptyState(root,'inbox','Sin expediente', flow?.error || 'Aún no tienes un expediente registrado.'); return; }
    thesisId = flow.thesis.id;
    StageFlow.render(root, flow, 'ESTUDIANTE');
  }
  StageFlow.bind(root,()=>thesisId,'ESTUDIANTE',load); load();
})();
</script>
