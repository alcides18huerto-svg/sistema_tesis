<?php 
$page_title = "Detalle de Tesis";
$module_name = "Detalle de Expediente";

include '../includes/header.php'; 
?>

<?php include '../includes/navbar.php'; ?>
            <div class="content-wrapper animate-fade-in">
                <button class="btn btn-outline" onclick="window.location.href='listado.php'" style="margin-bottom:var(--space-4);">
                    ← Volver al listado
                </button>
                
                <div id="loadingState" style="text-align:center; padding:var(--space-8); color:var(--color-text-muted);">
                    <p style="font-size:1.2rem;">⏳ Cargando información del expediente...</p>
                </div>

                <div id="detailContainer" style="display:none;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:var(--space-2); flex-wrap:wrap; gap:var(--space-2);">
                        <h1 id="thesisTitle" style="margin-bottom:var(--space-2); max-width:80%; font-size:1.6rem; line-height:1.3;">
                            Cargando título...
                        </h1>
                        <span id="thesisStatusBadge" style="background:var(--color-surface-hover); padding:4px 14px; border-radius:16px; font-size:0.88rem; font-weight:600;">
                            Estado
                        </span>
                    </div>

                    <p id="thesisMeta" style="color:var(--color-text-muted); margin-bottom:var(--space-6); font-size:0.95rem;">
                        Cargando metadatos del expediente...
                    </p>

                    <div style="display:grid; grid-template-columns:2fr 1fr; gap:var(--space-6);">
                        <div>
                            <div class="card" style="padding:var(--space-6); margin-bottom:var(--space-4);">
                                <h3 style="margin-bottom:var(--space-3);">📋 Información General</h3>
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:var(--space-3); font-size:0.9rem;">
                                    <p><b>Estado Actual:</b> <span id="infoStatus">Cargando...</span></p>
                                    <p><b>Fecha de Registro:</b> <span id="infoDate">—</span></p>
                                    <p><b>Asesor:</b> <span id="infoAdvisor">—</span></p>
                                    <p><b>Número de Expediente:</b> <span id="infoExpediente">—</span></p>
                                </div>
                            </div>

                            <div class="card" style="padding:var(--space-6); margin-bottom:var(--space-4);">
                                <h3 style="margin-bottom:var(--space-3);">📄 Documentos Adjuntos</h3>
                                <ul id="docsList" style="list-style:none;">
                                    <li style="padding:var(--space-2) 0; color:var(--color-text-muted); font-size:0.85rem;">Cargando documentos...</li>
                                </ul>
                            </div>

                            <div class="card" style="padding:var(--space-6);">
                                <h3 style="margin-bottom:var(--space-3);">👁️ Contenido del Documento</h3>
                                <div id="docViewerContainer" style="min-height:220px; display:flex; align-items:center; justify-content:center; background:var(--color-surface-hover); border:1px solid var(--glass-border); border-radius:12px; padding:var(--space-4);">
                                    <p style="color:var(--color-text-muted); font-size:0.85rem;">Seleccione un documento para ver su contenido.</p>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div class="card" style="padding:var(--space-6); margin-bottom:var(--space-4);">
                                <h3 style="margin-bottom:var(--space-3);">👥 Jurado Evaluador</h3>
                                <ul id="juryList" style="list-style:none; font-size:0.9rem;">
                                    <li style="padding:var(--space-2) 0; color:var(--color-text-muted);">Cargando jurados...</li>
                                </ul>
                            </div>

                            <div class="card" style="padding:var(--space-6); text-align:center;">
                                <p style="color:var(--color-text-muted); font-size:0.85rem;">Plazo normativo de evaluación</p>
                                <h2 id="remainingDays" style="font-size:3.2rem; color:var(--color-warning); margin:var(--space-2) 0;">—</h2>
                                <p style="color:var(--color-text-muted); font-size:0.85rem;">días hábiles restantes (Reglamento UNHEVAL)</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

<?php include '../includes/footer.php'; ?>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>
<script src="../js/api.js"></script>
<script src="../js/auth.js"></script>
<script src="../js/document-viewer.js"></script>
<script src="tesis.js"></script>
