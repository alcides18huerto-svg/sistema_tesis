<?php
/**
 * Panel de IA del administrador — SOLO configuración avanzada.
 * La interfaz del modelo entrenado (KPIs, corpus, entrenamiento y simulador)
 * se retira de la vista, pero el modelo, sus endpoints y su lógica interna
 * permanecen intactos en el backend.
 */
$page_title  = "Configuración Avanzada de IA";
$module_name = "Administración de Inteligencia Artificial";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-4xl mx-auto space-y-6 animate-fade-in">

            <!-- Hero -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow flex items-center gap-1.5 text-indigo-600 font-bold">
                        <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Configuración avanzada
                    </p>
                    <h1 class="page-title text-slate-900">Configuración avanzada de IA</h1>
                    <p class="page-subtitle text-slate-500">
                        Configure la credencial del agente IA externo. El modelo predictivo ya entrenado
                        sigue activo e intacto en el sistema.
                    </p>
                </div>
                <div class="row gap-2 shrink-0">
                    <button type="button" class="btn btn-outline btn-sm" onclick="loadAgentApiKey()">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Actualizar</span>
                    </button>
                    <a href="asistente-ia.php" class="btn btn-primary btn-sm">
                        <i data-lucide="sliders-horizontal" class="w-4 h-4"></i>
                        <span>Panel completo</span>
                    </a>
                </div>
            </div>

            <!-- ============================================================== -->
            <!-- CONFIGURACIÓN AVANZADA — API KEY DEL AGENTE IA (opcional)       -->
            <!-- ============================================================== -->
            <section class="card p-6 bg-white border border-slate-200 shadow-sm space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                    <div class="min-w-0">
                        <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
                            <i data-lucide="key-round" class="w-5 h-5 text-indigo-600"></i>
                            API key del agente IA
                        </h2>
                        <p class="text-xs text-slate-500 mt-1">
                            Credencial <strong>opcional</strong> para un proveedor compatible con OpenAI.
                            El modelo entrenado y su lógica interna no se modifican.
                        </p>
                    </div>
                    <span class="badge badge-neutral shrink-0">Opcional</span>
                </div>

                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="password" id="agentApiKey" class="input flex-1" autocomplete="off"
                           placeholder="sk-… (deje en blanco si el proveedor no requiere autenticación)">
                    <button type="button" id="agentApiKeySave" class="btn btn-primary btn-sm shrink-0"
                            onclick="saveAgentApiKey()">
                        <i data-lucide="save" width="14" height="14"></i><span>Guardar</span>
                    </button>
                </div>
                <p class="text-[11px] text-slate-400" id="agentApiKeyHint">Cargando estado…</p>
            </section>

        </div>
    </main>
</div>

<?php include '../includes/footer.php'; ?>
<script src="../js/config.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/api.js?v=<?php echo @filemtime(__DIR__ . '/../js/api.js') ?: 1; ?>"></script>
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script>
/**
 * Configuración avanzada del agente externo. Reutiliza los endpoints
 * /api/ai/llm/config; no altera el modelo local ni sus rutas.
 */
(function () {
    'use strict';
    let agentCfg = null;

    window.loadAgentApiKey = async function () {
        const hint = document.getElementById('agentApiKeyHint');
        const cfg = await api.get('/ai/llm/config');
        if (!cfg || cfg.error) {
            if (hint) hint.textContent = 'No se pudo consultar la configuración del agente.';
            return;
        }
        agentCfg = cfg;
        if (hint) {
            hint.textContent = cfg.api_key_set
                ? `Clave registrada: ${cfg.api_key_masked || '••••'}${cfg.enabled ? ' · agente habilitado' : ' · agente deshabilitado'}`
                : 'Sin clave registrada. El proveedor puede funcionar sin API key (endpoints locales).';
        }
    };

    window.saveAgentApiKey = async function () {
        const input = document.getElementById('agentApiKey');
        const btn = document.getElementById('agentApiKeySave');
        const key = (input?.value || '').trim();

        if (!agentCfg) {
            UI.notify('Aún no se cargó la configuración del agente.', 'warning');
            return;
        }

        UI.setLoading(btn, true, 'Guardando…');
        const res = await api.put('/ai/llm/config', {
            base_url: agentCfg.base_url,
            model: agentCfg.model,
            api_key: key,
            enabled: !!agentCfg.enabled
        });
        UI.setLoading(btn, false);

        if (!res || res.error) {
            UI.notify((res && res.error) || 'No se pudo guardar la API key.', 'error');
            return;
        }

        if (input) input.value = '';
        agentCfg = res.config || agentCfg;
        UI.notify('API key del agente guardada.', 'success');
        loadAgentApiKey();
    };

    document.addEventListener('DOMContentLoaded', loadAgentApiKey);
})();
</script>
