<?php
include __DIR__ . '/header.php';
include __DIR__ . '/sidebar.php';
?>
<style>
    #jurySelectionForm[hidden], #jurySelectionRetry[hidden] { display: none; }
</style>
<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include __DIR__ . '/navbar.php'; ?>
    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6">
            <section class="card card-pad space-y-4">
                <h1 class="page-title"><?php echo htmlspecialchars($page_title); ?></h1>
                <p class="page-subtitle">Seleccione una tesis asignada para continuar.</p>
                <p id="jurySelectionStatus" role="status">Cargando tesis asignadas…</p>
                <form id="jurySelectionForm" action="<?php echo htmlspecialchars($jury_target); ?>" method="get" hidden>
                    <label class="label" for="juryThesisSelect">Tesis asignada</label>
                    <select id="juryThesisSelect" name="id" class="select" required></select>
                    <div class="mt-4">
                        <button type="submit" class="btn btn-primary">Abrir expediente</button>
                    </div>
                </form>
                <button id="jurySelectionRetry" type="button" class="btn btn-outline" hidden>Reintentar</button>
            </section>
        </div>
<?php include __DIR__ . '/footer.php'; ?>
<script src="../js/api.js?v=<?php echo filemtime(__DIR__ . '/../js/api.js'); ?>"></script>
<script src="../js/auth.js?v=<?php echo filemtime(__DIR__ . '/../js/auth.js'); ?>"></script>
<script>
(function () {
    const form = document.getElementById('jurySelectionForm');
    const select = document.getElementById('juryThesisSelect');
    const status = document.getElementById('jurySelectionStatus');
    const retry = document.getElementById('jurySelectionRetry');

    async function load() {
        retry.hidden = true;
        form.hidden = true;
        status.textContent = 'Cargando tesis asignadas…';
        try {
            const theses = await api.get('/theses/');
            if (!Array.isArray(theses)) throw new Error('No se pudieron cargar las tesis asignadas.');
            select.replaceChildren();
            for (const thesis of theses) {
                const option = document.createElement('option');
                option.value = thesis.id;
                option.textContent = `${thesis.title || 'Sin título'} — ${thesis.author || 'Tesista registrado'}`;
                select.appendChild(option);
            }
            status.textContent = theses.length ? 'Elija el expediente que desea revisar.' : 'No tiene tesis asignadas.';
            form.hidden = theses.length === 0;
        } catch (error) {
            status.textContent = 'No se pudieron cargar las tesis asignadas. Intente nuevamente.';
            retry.hidden = false;
        }
    }

    retry.addEventListener('click', load);
    load();
})();
</script>
