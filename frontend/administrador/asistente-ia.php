<?php
$page_title  = "Asistente IA de Revisión de Tesis";
$module_name = "Administración de Inteligencia Artificial";

include '../includes/header.php';
include '../includes/sidebar.php';
?>

<div class="lg:pl-64 flex h-screen flex-col pt-16 overflow-hidden">
    <?php include '../includes/navbar.php'; ?>

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div class="max-w-7xl mx-auto space-y-6 animate-fade-in">

            <!-- Hero de la página -->
            <div class="page-hero">
                <div class="min-w-0">
                    <p class="eyebrow flex items-center gap-1.5 text-indigo-600 font-bold">
                        <i data-lucide="bot" class="w-3.5 h-3.5"></i> Asistente Externo (LLM)
                    </p>
                    <h1 class="page-title text-slate-900">Asistente IA de Revisión de Tesis</h1>
                    <p class="page-subtitle text-slate-500">
                        Conecte una API key compatible con OpenAI (OpenAI, Groq, DeepSeek, OpenRouter, Gemini…)
                        para que el asistente lea el documento y emita un dictamen académico: fortalezas,
                        debilidades, metodología, originalidad y preguntas para la defensa.
                    </p>
                </div>
                <div class="row gap-2 shrink-0">
                    <span id="connBadge" class="badge badge-neutral">
                        <i data-lucide="plug-zap" class="w-3.5 h-3.5"></i> Verificando…
                    </span>
                    <button type="button" id="refreshBtn" class="btn btn-outline btn-sm" onclick="loadConfig()">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Actualizar</span>
                    </button>
                    <a href="modelos-ia.php" class="btn btn-outline btn-sm text-indigo-600 border-indigo-200 hover:bg-indigo-50">
                        <i data-lucide="cpu" class="w-4 h-4"></i>
                        <span>Modelos locales</span>
                    </a>
                </div>
            </div>

            <!-- ============================================================ -->
            <!-- CONEXIÓN CON EL PROVEEDOR IA                                 -->
            <!-- ============================================================ -->
            <section class="card p-6 bg-white border border-slate-200 shadow-sm space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                    <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
                        <i data-lucide="key-round" class="w-5 h-5 text-indigo-600"></i>
                        Conexión con el proveedor de IA
                    </h2>
                    <p class="text-xs text-slate-500">
                        La API key se guarda <strong>cifrada</strong> en la base de datos y nunca se muestra completa.
                    </p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label for="llmProvider" class="label">Proveedor (plantilla)</label>
                        <select id="llmProvider" class="select" onchange="applyProviderPreset()">
                            <option value="openai">OpenAI</option>
                            <option value="groq">Groq</option>
                            <option value="deepseek">DeepSeek</option>
                            <option value="openrouter">OpenRouter</option>
                            <option value="gemini">Google Gemini</option>
                            <option value="custom">Personalizado / otro</option>
                        </select>
                    </div>

                    <div>
                        <label for="llmModel" class="label">Modelo *</label>
                        <input type="text" id="llmModel" class="input" placeholder="gpt-4o-mini" maxlength="120">
                    </div>

                    <div class="md:col-span-2">
                        <label for="llmBaseUrl" class="label">URL base (endpoint compatible con OpenAI) *</label>
                        <input type="url" id="llmBaseUrl" class="input" placeholder="https://api.openai.com/v1" maxlength="255">
                        <p class="text-[11px] text-slate-400 mt-1">Sin barra final: se le agrega <code>/chat/completions</code>.</p>
                    </div>

                    <div class="md:col-span-2">
                        <label for="llmApiKey" class="label">API key <span class="text-slate-400 font-normal">(opcional)</span></label>
                        <div class="flex gap-2">
                            <input type="password" id="llmApiKey" class="input flex-1"
                                   placeholder="sk-…  (deje en blanco si el proveedor no requiere autenticación)"
                                   autocomplete="off">
                            <button type="button" class="btn btn-outline btn-sm" onclick="toggleKeyVisibility()" title="Mostrar/ocultar">
                                <i data-lucide="eye" class="w-4 h-4"></i>
                            </button>
                        </div>
                        <p class="text-[11px] text-slate-400 mt-1" id="keyHint">Clave actual: sin registrar. El proveedor puede funcionar sin API key (p. ej. endpoints locales).</p>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <label class="flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" id="llmEnabled" class="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500">
                        <span class="text-sm font-semibold text-slate-700">Habilitar asistente IA</span>
                    </label>

                    <div class="row gap-2">
                        <button type="button" id="testBtn" class="btn btn-outline btn-sm" onclick="testConnection()">
                            <i data-lucide="activity" class="w-4 h-4"></i>
                            <span>Probar conexión</span>
                        </button>
                        <button type="button" id="saveBtn" class="btn btn-primary btn-sm" onclick="saveConfig()">
                            <i data-lucide="save" class="w-4 h-4"></i>
                            <span>Guardar configuración</span>
                        </button>
                    </div>
                </div>

                <p class="text-xs text-slate-500" id="configStatus">Cargando configuración…</p>
            </section>

            <!-- ============================================================ -->
            <!-- REVISIÓN DE UNA TESIS CON EL ASISTENTE                       -->
            <!-- ============================================================ -->
            <section class="card p-6 bg-white border border-slate-200 shadow-sm space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                    <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
                        <i data-lucide="file-search" class="w-5 h-5 text-indigo-600"></i>
                        Revisar una tesis con el asistente
                    </h2>
                    <span class="text-xs text-slate-500">El resultado es una <strong>sugerencia</strong>: no modifica evaluaciones.</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
                    <div>
                        <label for="thesisSelect" class="label">Expediente / tesis</label>
                        <select id="thesisSelect" class="select">
                            <option value="">— Cargando tesis… —</option>
                        </select>
                    </div>
                    <div>
                        <label for="reviewInstructions" class="label">Instrucciones del evaluador</label>
                        <input type="text" id="reviewInstructions" class="input"
                               placeholder="Ej: enfócate en el diseño metodológico" maxlength="500">
                    </div>
                </div>

                <div class="row gap-2">
                    <button type="button" id="reviewBtn" class="btn btn-primary btn-sm" onclick="runReview()">
                        <i data-lucide="sparkles" class="w-4 h-4"></i>
                        <span>Generar revisión con IA</span>
                    </button>
                    <span class="text-xs text-slate-400" id="reviewHint">Extracción del PDF/Word + análisis del sistema + dictamen del modelo externo.</span>
                </div>

                <!-- Resultado -->
                <div id="reviewResult" class="hidden space-y-4 pt-2 border-t border-slate-100"></div>
            </section>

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
<script src="../js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: 1; ?>"></script>
<script src="../js/auth.js?v=<?php echo @filemtime(__DIR__ . '/../js/auth.js') ?: 1; ?>"></script>
<script src="asistente-ia.js?v=<?php echo @filemtime(__DIR__ . '/asistente-ia.js') ?: 1; ?>"></script>
