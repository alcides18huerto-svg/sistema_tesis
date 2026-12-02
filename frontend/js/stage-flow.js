/** stage-flow.js — Componente reutilizable del Flujo de Etapas Dinámico (3 roles). */
(function (window) {
  "use strict";
  const STATUS = {
    completado: { icon: "check-circle-2", label: "Completado", cls: "is-done", badge: "badge-success" },
    en_proceso: { icon: "loader", label: "En progreso", cls: "is-active", badge: "badge-primary" },
    en_revision: { icon: "clock", label: "En revisión", cls: "is-review", badge: "badge-warning" },
    observado_secretaria: { icon: "clock", label: "Pendiente de Secretaría", cls: "is-review", badge: "badge-warning" },
    observado: { icon: "alert-triangle", label: "Observado", cls: "is-review", badge: "badge-danger" },
    pendiente: { icon: "clock", label: "Pendiente", cls: "is-pending", badge: "badge-neutral" }
  };
  const esc = (v) => window.UI.escapeHTML(v ?? "");

  function stepperHTML(flow) {
    if (window.ExpedienteUI) return window.ExpedienteUI.stepperHtml(flow);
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

  function stageCardHTML(s, role, thesisDocs, thesis, session) {
    const st = STATUS[s.status] || STATUS.pendiente;
    // Documentos propios de la etapa (más los legados sin etapa). No se
    // mezclan los archivos de otras etapas.
    const stageDocs = window.StageDocuments
      ? window.StageDocuments.documentsForStage(s, thesis)
      : ((s.documents && s.documents.length) ? s.documents : (thesisDocs || []));
    const obs = (s.observations || []).map(o =>
      `<li class="list-item"><div><span class="badge badge-warning">${esc(o.category)}</span>
       <p class="text-xs mt-1">${esc(o.content)}</p><p class="text-[11px] text-slate-400">${esc(o.author_role)} · ${esc(o.created_at)}</p></div></li>`).join("");
    const cl = s.checklist;
    const canUpload = role === "TESISTA" && (s.status === "en_proceso" || s.status === "observado");
    const canSubmit = canUpload && (!cl || cl.complete) && (s.documents || []).length + ((cl && cl.items.filter(i => i.uploaded).length) || 0) > 0;
    const canReview = false;
    const canValidate = (role === "SECRETARIA" || role === "ADMINISTRADOR")
      && s.status === "observado_secretaria";
    const locked = s.status === "pendiente";
    const plazo = window.StageDocuments && s.deadline ? window.StageDocuments.deadlineHtml(s.deadline) : "";
    const submitAction = canSubmit
      ? `<button type="button" class="btn btn-primary w-full" data-action="submit"><i data-lucide="send" class="w-4 h-4"></i>Enviar a revisión</button>`
      : "";
    const docCards = !locked && window.StageDocuments
      ? window.StageDocuments.uploadFieldsHtml(s.code, stageDocs, {
          observado: s.status === "observado",
          stageStatus: s.status,
          canUpload: canUpload,
          requestKey: s.id,
          thesisId: thesis && thesis.id,
          stageId: s.id,
          thesis: thesis,
          session: session,
          footerHtml: submitAction
        })
      : "";

    return `<section class="card card-pad stack-sm" data-stage-id="${s.id}" data-stage-code="${esc(s.code)}">
      <div class="row-between"><h3 class="section-title"><i data-lucide="${st.icon}" class="w-5 h-5"></i>${esc(s.name)}</h3>
      <span class="badge ${st.badge}">${esc(st.label)}</span></div>
      ${plazo}
      ${locked ? `<div class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 flex items-center gap-2">
        <i data-lucide="lock" class="w-4 h-4"></i>Disponible solo después de aprobar la etapa anterior.</div>` : ""}
      ${docCards}
      ${obs ? `<ul class="stack-sm">${obs}</ul>` : ""}
      <div class="flex flex-wrap gap-2">
        ${canReview ? `<button class="btn btn-primary" data-action="approve">Aprobar</button>
          <button class="btn btn-danger" data-action="observe">Observar / Rechazar</button>` : ""}
        ${canValidate ? `<button class="btn btn-primary" data-action="validate">${
          s.status === "observado_secretaria" ? "Enviar subsanación al tesista" : "Visto bueno (Secretaría)"
        }</button>` : ""}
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
        <div class="row-between"><dt class="text-slate-500">N.º de expediente</dt><dd class="font-bold">${esc(t.cut_code || t.expediente_code || "—")}</dd></div>
      </dl>
      ${cur && cur.deadline && window.StageDocuments ? window.StageDocuments.deadlineHtml(cur.deadline) : ""}
      <ul>${events}</ul></aside>`;
  }
  function render(root, flow, role) {
    const header = window.ExpedienteUI
      ? window.ExpedienteUI.headerHtml(flow)
      : `<section class="card card-pad stack-sm">
          <h2 class="page-title">${esc(flow.thesis.title)}</h2>${stepperHTML(flow)}</section>`;
    root.innerHTML = `${header}
      <div class="stage-flow-layout">
        <div class="stage-flow-main stack">${(flow.stages || []).map(s => stageCardHTML(s, role, flow.thesis && flow.thesis.documents, flow.thesis, window.UI && window.UI.session ? window.UI.session() : null)).join("")}</div>
        ${sidebarHTML(flow)}</div>`;
    window.UI.refreshIcons();
  }
  async function bind(root, thesisId, role, reload) {
    const tid = () => (typeof thesisId === "function" ? thesisId() : thesisId);
    if (window.StageDocuments) {
      window.StageDocuments.bindUploadForms(root, (form) => {
        const card = form.closest("[data-stage-id]");
        if (!card) return null;
        const stageId = card.dataset.stageId;
        return (file, docType) => {
          const meta = { type: docType, name: file.name };
          if (window.services?.stages?.uploadDocument) {
            return window.services.stages.uploadDocument(tid(), stageId, file, meta);
          }
          const fd = new FormData();
          fd.append("file", file);
          fd.append("type", docType);
          fd.append("name", file.name);
          return api.post(`/stages/thesis/${tid()}/stages/${stageId}/documents`, fd);
        };
      }, reload);
    }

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
      if (input && input.closest("[data-stage-request-form]")) return;
      if (!input || !input.files[0]) return;
      const card = input.closest("[data-stage-id]");
      const docType = input.dataset.docType || "PDF_TESIS";
      const requestKey = input.closest("[data-stage-request-root]")?.dataset.requestKey;
      const requestWasOpen = !!input.closest("[data-stage-request-modal]")?.open;
      if (window.StageDocuments) {
        const check = window.StageDocuments.validateFile(card.dataset.stageCode, docType, input.files[0]);
        if (!check.ok) { window.UI.notify(check.error, "error"); input.value = ""; return; }
      }
      const fd = new FormData();
      fd.append("file", input.files[0]);
      fd.append("type", docType);
      fd.append("name", input.files[0].name);
      const data = await (window.services?.stages?.uploadDocument(tid(), card.dataset.stageId, input.files[0], { type: docType, name: input.files[0].name })
        || api.post(`/stages/thesis/${tid()}/stages/${card.dataset.stageId}/documents`, fd));
      if (data && data.error) window.UI.notify(data.error || "Error al subir", "error");
      else {
        window.UI.notify("Documento subido", "success");
        input.value = "";
        await reload();
        if (requestWasOpen && requestKey && window.StageDocuments) window.StageDocuments.openRequest(requestKey);
      }
    });
  }
  window.StageFlow = { render, bind, stepperHTML };
})(window);
