<?php
$page_title  = "Restricción de accesitarios";
$module_name = "Configuración";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-3xl mx-auto space-y-6 animate-fade-in">

            <div class="page-hero">
                <div class="min-w-0">
                    <h1 class="page-title">Restricción de accesitarios</h1>
                </div>
            </div>

            <section class="card card-flush">
                <div class="card-header">
                    <div class="section-title">
                        <i data-lucide="users" width="17" height="17" style="color:var(--c-slate-500)"></i>
                        Accesitarios por tesis
                    </div>
                </div>
                <div class="card-body space-y-4">
                    <p class="text-muted" style="font-size:.875rem">
                        Controla el número máximo de <strong>accesitarios</strong> que Secretaría puede asignar a una tesis.
                        Deshabilitado: máximo 1. Habilitado: máximo 2. Este permiso solo puede gestionarlo el administrador.
                    </p>

                    <label class="row gap-2 items-center">
                        <input type="checkbox" id="accesitariosEnabled">
                        <span>Permitir dos accesitarios (máximo 2)</span>
                    </label>

                    <p id="accesitariosMax" class="text-muted" style="font-size:.8rem"></p>
                    <p id="accesitariosMsg" class="form-error hidden"></p>

                    <div class="modal-footer" style="padding:0">
                        <button type="button" id="saveAccesitarios" class="btn btn-primary">
                            <i data-lucide="save" width="15" height="15"></i>
                            <span>Guardar</span>
                        </button>
                    </div>
                </div>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/config.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script>
document.addEventListener('DOMContentLoaded', async () => {
    if (typeof checkSession === 'function') checkSession();
    const cb = document.getElementById('accesitariosEnabled');
    const maxEl = document.getElementById('accesitariosMax');
    const msg = document.getElementById('accesitariosMsg');
    const btn = document.getElementById('saveAccesitarios');

    async function load() {
        const res = await api.get('/users/settings/accesitarios');
        if (res && res.error) { showMsg(res.error); return; }
        cb.checked = !!res.accesitarios_enabled;
        maxEl.textContent = `Máximo actual: ${res.accesitarios_max} accesitario(s).`;
    }

    function showMsg(text, isError = true) {
        msg.textContent = text;
        msg.classList.toggle('hidden', !text);
        msg.style.color = isError ? 'var(--c-red-600,#dc2626)' : 'var(--c-green-700,#15803d)';
    }

    btn.addEventListener('click', async () => {
        const res = await api.put('/users/settings/accesitarios', { accesitarios_enabled: cb.checked });
        if (res && res.error) { showMsg(res.error); return; }
        maxEl.textContent = `Máximo actual: ${res.accesitarios_max} accesitario(s).`;
        showMsg(res.message || 'Configuración actualizada.', false);
    });

    await load();
    if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
});
</script>
