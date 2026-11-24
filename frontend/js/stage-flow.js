/** stage-flow.js — Componente reutilizable del Flujo de Etapas Dinámico (3 roles). */
(function (window) {
  "use strict";
  const STATUS = {
    completado: { icon: "check-circle-2", label: "Completado", cls: "is-done", badge: "badge-success" },
    en_proceso: { icon: "loader", label: "En progreso", cls: "is-active", badge: "badge-primary" },
    en_revision: { icon: "clock", label: "En revisión", cls: "is-review", badge: "badge-warning" },
    observado: { icon: "alert-triangle", label: "Observado", cls: "is-review", badge: "badge-danger" },
    pendiente: { icon: "clock", label: "Pendiente", cls: "is-pending", badge: "badge-neutral" }
  };
  const esc = (v) => window.UI.escapeHTML(v ?? "");
  function stepperHTML(flow) {
    const items = (flow.stages || []).map((s, i) => {
      const st = STATUS[s.status] || STATUS.pendiente;
      const last = i === flow.stages.length - 1;
      return `<li class="stage-step ${st.cls}">
        <div class="stage-dot"><i data-lucide="${st.icon}" class="w-4 h-4"></i></div>
        ${last ? "" : '<div class="stage-line"></div>'}
        <div class="stage-meta"><p class="stage-name">${esc(s.name)}</p>
        <span class="badge ${st.badge}">${esc(st.label)}</span></div></li>`;
    }).join("");
    return `<ol class="stage-stepper">${items}</ol>
      <div class="flex items-center gap-3 mt-4">
        <div class="progress flex-1"><span style="width:${flow.progress_percent || 0}%"></span></div>
        <strong class="text-sm text-[#14532d]">${flow.progress_percent || 0}%</strong></div>`;
  }
  function stageCardHTML(s, role) {
    const st = STATUS[s.status] || STATUS.pendiente;
    const docs = (s.documents || []).map(d =>
      `<li class="list-item"><span class="flex items-center gap-2 text-xs"><i data-lucide="file-text" class="w-4 h-4 text-slate-400"></i>${esc(d.name)}</span>
       <span class="text-[11px] text-slate-400">${esc(d.uploaded_at || "")}</span></li>`).join("") || '<li class="text-xs text-slate-400">Sin documentos aún.</li>';
    const obs = (s.observations || []).map(o =>
      `<li class="list-item"><div><span class="badge badge-warning">${esc(o.category)}</span>
       <p class="text-xs mt-1">${esc(o.content)}</p><p class="text-[11px] text-slate-400">${esc(o.author_role)} · ${esc(o.created_at)}</p></div></li>`).join("");
    const cl = s.checklist;
    const checklist = cl && Array.isArray(cl.items) ? `<ul class="stack-sm">${cl.items.map(i =>
      `<li class="list-item"><span class="flex items-center gap-2 text-xs"><i data-lucide="${i.uploaded ? "check-circle-2" : (i.optional ? "minus-circle" : "alert-circle")}" class="w-4 h-4 ${i.uploaded ? "text-emerald-600" : (i.optional ? "text-slate-400" : "text-amber-600")}"></i>${esc(i.label)}${i.optional ? " (opcional)" : ""}</span><span class="text-[11px] text-slate-400">${i.uploaded ? "Subido" : "Pendiente"}</span></li>`).join("")}</ul>` : "";
    const canUpload = role === "TESISTA" && (s.status === "en_proceso" || s.status === "observado");
    const canSubmit = canUpload && (!cl || cl.complete) && (s.documents || []).length + ((cl && cl.items.filter(i => i.uploaded).length) || 0) > 0;
    const canReview = role === "JURADO" && s.status === "en_revision";
    const canValidate = (role === "SECRETARIA" || role === "ADMINISTRADOR") && (s.status === "en_revision" || s.status === "completado");
    const locked = s.status === "pendiente";
    const plazo = window.StageDocuments && s.deadline ? window.StageDocuments.deadlineHtml(s.deadline) : "";
    return `<section class="card card-pad stack-sm" data-stage-id="${s.id}" data-stage-code="${esc(s.code)}">
      <div class="row-between"><h3 class="section-title"><i data-lucide="${st.icon}" class="w-5 h-5"></i>${esc(s.name)}</h3>
      <span class="badge ${st.badge}">${esc(st.label)}</span></div>
      ${plazo}
      ${locked ? `<div class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 flex items-center gap-2">
        <i data-lucide="lock" class="w-4 h-4"></i>Disponible solo después de aprobar la etapa anterior.</div>` : ""}
      ${checklist ? `<h4 class="eyebrow">Documentos requeridos</h4>${checklist}` : ""}
      <ul class="stack-sm">${docs}</ul>
      ${canUpload ? `<label class="dropzone" data-dropzone><span class="dropzone-icon"><i data-lucide="upload-cloud" class="w-6 h-6"></i></span>
        <span class="dropzone-title">Subir PDF de esta etapa</span><span class="dropzone-hint">Solo PDF/DOC/DOCX</span>
        <input type="file" accept=".pdf,.doc,.docx" data-file-input></label>` : ""}
      ${obs ? `<h4 class="eyebrow">Observaciones</h4><ul class="stack-sm">${obs}</ul>` : ""}
      <div class="flex flex-wrap gap-2">
        ${canSubmit ? `<button class="btn btn-primary" data-action="submit">Enviar a revisión</button>` : ""}
        ${canReview ? `<button class="btn btn-primary" data-action="approve">Aprobar</button>
          <button class="btn btn-danger" data-action="observe">Observar / Rechazar</button>` : ""}
        ${canValidate ? `<button class="btn btn-primary" data-action="validate">Visto bueno (Secretaría)</button>` : ""}
      </div>
      ${(canReview) ? `<label class="label" for="obs-${s.id}">Observaciones del Asesor</label>
        <textarea id="obs-${s.id}" data-obs class="textarea" rows="3" placeholder="Metodología, normas APA, formato..."></textarea>
        <select data-cat class="select"><option value="general">General</option><option value="metodologia">Metodología</option>
        <option value="apa">Normas APA</option><option value="formato">Formato</option><option value="contenido">Contenido</option></select>` : ""}
    </section>`;
  }
  function sidebarHTML(flow) {
    const t = flow.thesis || {};
    const done = (flow.stages || []).filter(s => s.status === "completado").length;
    const cur = flow.current_stage;
    const events = (flow.events || []).map(e =>
      `<li class="timeline-item"><p class="text-xs font-semibold">${esc(e.description)}</p>
       <p class="text-[11px] text-slate-400">${esc(e.created_at)} · ${esc(e.actor_role || "")}</p></li>`).join("") || '<li class="text-xs text-slate-400">Sin eventos.</li>';
    return `<aside class="card card-pad stack-sm">
      <h3 class="section-title"><i data-lucide="activity" class="w-5 h-5"></i>Panel de Seguimiento</h3>
      <dl class="stack-xs text-xs">
        <div class="row-between"><dt class="text-slate-500">Estado actual</dt><dd class="font-bold">${esc(cur ? cur.name : "Completado")}</dd></div>
        <div class="row-between"><dt class="text-slate-500">Etapas completadas</dt><dd class="font-bold">${done}/3</dd></div>
        <div class="row-between"><dt class="text-slate-500">N° Mesa de Partes (CUT)</dt><dd class="font-bold">${esc(t.cut_code || t.expediente_code || "—")}</dd></div>
        <div class="row-between"><dt class="text-slate-500">Expediente</dt><dd class="font-bold">${esc(t.expediente_code || "—")}</dd></div>
      </dl>
      ${cur && cur.deadline && window.StageDocuments ? window.StageDocuments.deadlineHtml(cur.deadline) : ""}
      <h4 class="eyebrow">Historial de eventos</h4><ul>${events}</ul></aside>`;
  }
  function render(root, flow, role) {
    root.innerHTML = `<section class="card card-pad stack-sm">
        <p class="eyebrow">Flujo de Etapas Dinámico</p>
        <h2 class="page-title">${esc(flow.thesis.title)}</h2>${stepperHTML(flow)}</section>
      <div class="stage-flow-layout">
        <div class="stage-flow-main stack">${(flow.stages || []).map(s => stageCardHTML(s, role)).join("")}</div>
        ${sidebarHTML(flow)}</div>`;
    window.UI.refreshIcons();
  }
  async function bind(root, thesisId, role, reload) {
    const tid = () => (typeof thesisId === "function" ? thesisId() : thesisId);
    root.addEventListener("click", async (ev) => {
      const btn = ev.target.closest("[data-action]");
      if (!btn) return;
      const card = btn.closest("[data-stage-id]");
      const stageId = card.dataset.stageId;
      const action = btn.dataset.action;
      const reviewUrl = `/stages/thesis/${tid()}/stages/${stageId}/review`;
      const validateUrl = `/stages/thesis/${tid()}/stages/${stageId}/secretaria-validate`;
      let res;
      if (action === "submit") res = await api.post(`/stages/thesis/${tid()}/stages/${stageId}/submit`, {});
      else if (action === "approve") res = await api.post(reviewUrl, { decision: "aprobado", observacion: card.querySelector("[data-obs]")?.value || "", category: card.querySelector("[data-cat]")?.value || "general" });
      else if (action === "observe") res = await api.post(reviewUrl, { decision: "observado", observacion: card.querySelector("[data-obs]")?.value || "", category: card.querySelector("[data-cat]")?.value || "general" });
      else if (action === "validate") res = await api.post(validateUrl, {});
      if (res && res.error) window.UI.notify(res.error, "error"); else { window.UI.notify(res.message || "Actualizado", "success"); reload(); }
    });
    root.addEventListener("change", async (ev) => {
      const input = ev.target.closest("[data-file-input]");
      if (!input || !input.files[0]) return;
      const card = input.closest("[data-stage-id]");
      const docType = input.dataset.docType || "PDF_TESIS";
      if (window.StageDocuments) {
        const check = window.StageDocuments.validateFile(card.dataset.stageCode, docType, input.files[0]);
        if (!check.ok) { window.UI.notify(check.error, "error"); input.value = ""; return; }
      }
      const fd = new FormData(); fd.append("file", input.files[0]);
      const data = await (window.services?.stages?.uploadDocument(tid(), card.dataset.stageId, input.files[0]) || api.post(`/stages/thesis/${tid()}/stages/${card.dataset.stageId}/documents`, fd));
      if (data && data.error) window.UI.notify(data.error || "Error al subir", "error"); else { window.UI.notify("PDF subido", "success"); reload(); }
    });
  }
  window.StageFlow = { render, bind, stepperHTML };
})(window);
