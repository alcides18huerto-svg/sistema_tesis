<?php
$page_title = "Flujo de Etapas — Jurado"; $module_name = "Portal del Jurado";
include '../includes/header.php'; include '../includes/sidebar.php';
?>
<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
<?php include '../includes/navbar.php'; ?>
<main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
<div class="max-w-7xl mx-auto space-y-6 animate-fade-in">
<section class="card card-pad stack-sm"><p class="eyebrow">Jurado evaluador</p><h1 class="page-title">Flujo de tesis asignadas</h1><label class="label" for="thesisSelect">Tesis asignada</label><select id="thesisSelect" class="select"></select></section>
<div id="subprocesosFlow"></div>

<section class="card card-pad stack-sm">
<p class="eyebrow">Detalle operativo</p>
<h2 class="text-base font-bold text-slate-900">Etapas de evaluación (Proyecto → Borrador → Sustentación)</h2></section>
<div id="stageFlowRoot" class="space-y-6"></div></div>
</main></div>
<?php include '../includes/footer.php'; ?>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/stage-flow.js?v=<?php echo @filemtime(__DIR__ . '/../js/stage-flow.js') ?: 1; ?>"></script>
<script src="../js/academico.js?v=<?php echo @filemtime(__DIR__ . '/../js/academico.js') ?: 1; ?>"></script>
<script src="../js/subprocesos-flow.js?v=<?php echo @filemtime(__DIR__ . '/../js/subprocesos-flow.js') ?: 1; ?>"></script>
<script>
(function(){
  const root=document.getElementById('stageFlowRoot'), sel=document.getElementById('thesisSelect');
  let thesisId=null;
  async function loadList(){ const rows=await api.get('/stages/docente/mis-tesis');
    sel.innerHTML=(rows||[]).map(r=>`<option value="${r.thesis.id}">${UI.escapeHTML(r.thesis.title)} (${r.progress_percent}%)</option>`).join('');
    if(rows && rows.length){ thesisId=rows[0].thesis.id; await loadFlow(); } else UI.emptyState(root,'inbox','Sin tesis asignadas','No tiene tesis asignadas como jurado.'); }
  async function loadFlow(){
    if(!thesisId) return;
    const flow=await api.get(`/stages/thesis/${thesisId}/flow`);
    StageFlow.render(root,flow,'JURADO');
    if(window.SubprocesosFlow) window.SubprocesosFlow.load(thesisId);
  }
  sel.addEventListener('change',()=>{ thesisId=+sel.value; loadFlow(); });
  StageFlow.bind(root,()=>thesisId,'JURADO',loadFlow); loadList();
})();
</script>
