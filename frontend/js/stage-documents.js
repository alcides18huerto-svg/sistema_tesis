/**
 * stage-documents.js — Configuración normativa de documentos del tesista.
 * ---------------------------------------------------------------------------
 * Una sola fuente de verdad en el cliente para:
 *   - tipos/extensiones/MIME/tamaño por etapa,
 *   - validación antes de subir y antes de enviar a revisión,
 *   - indicador de los 15 días hábiles en revisión/subsanación.
 * Conserva las llamadas existentes de api.js y stage-flow.js.
 */
(function (window) {
    'use strict';

    const MAX_BYTES = 20 * 1024 * 1024; // 20 MB (igual que MAX_CONTENT_LENGTH del backend)

    const PDF = {
        extensions: ['.pdf'],
        mimes: ['application/pdf'],
        hint: 'Solo PDF · Máx. 20 MB',
    };
    const OFIMATICA = {
        extensions: ['.pdf', '.doc', '.docx'],
        mimes: [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        hint: 'PDF, DOC o DOCX · Máx. 20 MB',
    };

    // `when: 'observado'` = se exige solo tras una observación del jurado.
    // `optional: true` = se puede subir pero NO bloquea el avance de etapa.
    const STAGES = {
        PROYECTO: [
            { type: 'PROYECTO', label: 'Proyecto de Tesis (PDF o Word)', ...OFIMATICA, hint: 'Planteamiento, marco teórico, hipótesis, metodología, cronograma y presupuesto' },
            { type: 'CARTA_APROBACION', label: 'Carta de aceptación del asesor', ...OFIMATICA },
            { type: 'REPORTE_SIMILITUD', label: 'Reporte de similitud', ...PDF },
            { type: 'BOLETA_PAGO', label: 'Comprobante de pago', ...OFIMATICA },
            { type: 'PROYECTO_CORREGIDO', label: 'Proyecto corregido (subsanación)', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz / carta de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        BORRADOR: [
            { type: 'BORRADOR', label: 'Borrador completo de la tesis', ...OFIMATICA, hint: 'Resultados, discusión, conclusiones y recomendaciones' },
            { type: 'CONFORMIDAD_ASESOR', label: 'Conformidad del asesor', ...OFIMATICA },
            { type: 'REPORTE_SIMILITUD', label: 'Reporte de similitud', ...PDF },
            { type: 'BOLETA_PAGO', label: 'Comprobante de pago', ...OFIMATICA },
            { type: 'BORRADOR_CORREGIDO', label: 'Borrador corregido (subsanación)', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz / carta de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        SUSTENTACION: [
            { type: 'SOLICITUD_SUSTENTACION', label: 'Solicitud de sustentación', ...OFIMATICA },
            { type: 'RECIBO_SUSTENTACION', label: 'Recibo final de pago por sustentación', ...OFIMATICA },
            { type: 'TESIS_FINAL', label: 'Ejemplar listo para defensa (PDF final)', ...PDF, hint: 'Versión definitiva aprobada con firmas y hojas preliminares' },
            { type: 'DIAPOSITIVAS', label: 'Diapositivas de exposición (opcional)', optional: true, ...PDF },
        ],
    };
    const STAGE_LABELS = {
        PROYECTO: 'Etapa 1 · Proyecto de tesis',
        BORRADOR: 'Etapa 2 · Borrador de tesis',
        SUSTENTACION: 'Etapa 3 · Sustentación',
    };

    function field(stageCode, docType) {
        return (STAGES[stageCode] || []).find(f => f.type === docType) || null;
    }

    function validateFile(stageCode, docType, file) {
        if (!file) return { ok: false, error: 'Seleccione un archivo.' };
        const wanted = String(docType || '').trim().toUpperCase();
        let cfg = (STAGES[stageCode] || []).find(f => f.type === wanted) || null;
        // Algunos tipos pertenecen a otras etapas (TESIS_FINAL, ACTA_SUSTENTACION, …)
        // y se buscan en el catálogo completo de etapas.
        if (!cfg) {
            Object.keys(STAGES).forEach((code) => {
                const found = (STAGES[code] || []).find(f => f.type === wanted);
                if (found) cfg = found;
            });
        }
        if (!cfg) return { ok: true, warning: 'Tipo no configurado; se valida en el servidor.' };

        if (file.size > MAX_BYTES) {
            return { ok: false, error: 'El archivo supera el tamaño máximo de 20 MB.' };
        }
        const name = (file.name || '').toLowerCase();
        const ext = name.lastIndexOf('.') !== -1 ? name.slice(name.lastIndexOf('.')) : '';
        if (!cfg.extensions.includes(ext)) {
            return { ok: false, error: `Extensión no válida. Se acepta: ${cfg.extensions.join(', ')}.` };
        }
        const mime = (file.type || '').toLowerCase();
        if (mime && !cfg.mimes.includes(mime)) {
            return { ok: false, error: `Tipo MIME no válido (${mime}). Se acepta: ${cfg.mimes.join(', ')}.` };
        }
        return { ok: true };
    }

    function missingForStage(stageCode, documents, options) {
        const opts = options || {};
        const presentes = new Set(
            (Array.isArray(documents) ? documents : []).map(d => normalizeType(d.type))
        );
        // Compatibilidad: los documentos subidos antes de tipar por requisito
        // se guardaban como PDF_TESIS/WORD_TESIS y equivalen al proyecto.
        if (presentes.has('PDF_TESIS') || presentes.has('WORD_TESIS')) {
            presentes.add('PROYECTO');
        }
        const requeridos = (STAGES[stageCode] || []).filter(f =>
            !f.optional && (!f.when || (f.when === 'observado' && opts.observado))
        );
        return requeridos
            .filter(f => !presentes.has(f.type))
            .map(f => f.label);
    }

    const esc = (v) => (window.UI && window.UI.escapeHTML
        ? window.UI.escapeHTML(v ?? '')
        : String(v ?? '').replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c])));

    function normalizeType(value) {
        return String(value || '').trim().toUpperCase();
    }

    /** Un documento por tipo: conserva el más reciente si hubiera duplicados. */
    function latestByType(documents) {
        const map = new Map();
        (Array.isArray(documents) ? documents : []).forEach((doc) => {
            const type = normalizeType(doc && doc.type);
            if (!type) return;
            const previous = map.get(type);
            if (!previous || String(doc.uploaded_at || '') >= String(previous.uploaded_at || '')) {
                map.set(type, doc);
            }
        });
        return map;
    }

    function configuredFields(stageCode, options) {
        const opts = options || {};
        return (STAGES[stageCode] || []).filter(f =>
            !f.when || (f.when === 'observado' && opts.observado)
        );
    }

    function docStatus(doc, stageStatus, conditional) {
        if (doc) {
            if (stageStatus === 'en_revision') {
                return { label: 'En revisión', badge: 'badge-warning', icon: 'clock', tone: 'is-review' };
            }
            if (stageStatus === 'completado') {
                return { label: 'Validado', badge: 'badge-success', icon: 'check-circle-2', tone: 'is-uploaded' };
            }
            return { label: 'Ya subido', badge: 'badge-success', icon: 'check-circle-2', tone: 'is-uploaded' };
        }
        if (conditional) {
            return { label: 'Requerido', badge: 'badge-danger', icon: 'alert-circle', tone: 'is-pending' };
        }
        return { label: 'Pendiente', badge: 'badge-neutral', icon: 'circle', tone: 'is-pending' };
    }

    function fileRowHtml(doc) {
        if (!doc) return '';
        const url = `../proxy.php?path=/api/documents/file/${encodeURIComponent(doc.id)}&download=1`;
        return `<div class="doc-card-file">
            <i data-lucide="paperclip" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="doc-card-filename" title="${esc(doc.name)}">${esc(doc.name || 'Documento')}</span>
            <span class="doc-card-date">${esc(doc.uploaded_at || '')}</span>
            <a class="doc-card-download" href="${url}" download
               aria-label="Descargar ${esc(doc.name || 'documento')}">
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
            </a>
        </div>`;
    }

    function docRowHtml(field, doc, ctx) {
        const conditional = field.when === 'observado';
        const optional = !!field.optional;
        const status = docStatus(doc, ctx.stageStatus, conditional);
        const canUpload = !!ctx.canUpload;
        const uploadLabel = doc ? 'Reemplazar' : 'Elegir archivo';
        const lockText = ctx.stageStatus === 'en_revision'
            ? 'Carga cerrada durante revisión'
            : 'Etapa cerrada';

        const action = canUpload
            ? `<div class="stage-request-upload">
                    <span class="stage-request-selected-file" data-selected-file-name aria-live="polite">Sin archivo nuevo seleccionado</span>
                    <label class="btn btn-outline btn-sm doc-card-upload">
                        <i data-lucide="${doc ? 'refresh-cw' : 'upload'}" class="w-3.5 h-3.5"></i>
                        <span>${uploadLabel}</span>
                        <input type="file" accept="${field.extensions.join(',')}"
                               data-file-input data-request-file data-doc-type="${esc(field.type)}">
                    </label>
               </div>`
            : `<span class="doc-card-locked"><i data-lucide="lock" class="w-3 h-3"></i>${lockText}</span>`;

        return `<tr data-doc-row data-doc-type="${esc(field.type)}">
            <td>
                <p class="text-xs font-semibold text-slate-800">${esc(field.label)}</p>
                <p class="doc-card-hint">${esc(field.hint)}</p>
                ${conditional ? '<span class="doc-card-flag">Tras observación</span>' : ''}
            </td>
            <td>
                <span class="badge ${status.badge} doc-card-badge">${esc(status.label)}</span>
                <p class="doc-card-req">${optional ? 'Opcional' : 'Obligatorio'}</p>
            </td>
            <td class="stage-request-file-cell">
                ${fileRowHtml(doc) || '<span class="text-xs text-slate-400">Sin archivo cargado</span>'}
            </td>
            <td>${action}</td>
        </tr>`;
    }

    function extraDocRowHtml(doc) {
        return `<tr>
            <td>
                <p class="text-xs font-semibold text-slate-800">${esc(doc.type || 'Documento adicional')}</p>
                <p class="doc-card-hint">Archivo adicional</p>
            </td>
            <td><span class="badge badge-success doc-card-badge">Ya subido</span></td>
            <td class="stage-request-file-cell">${fileRowHtml(doc)}</td>
            <td><span class="text-xs text-slate-400">—</span></td>
        </tr>`;
    }

    function requestDetailsHtml(thesis, session, canEdit) {
        if (!thesis) return '';
        const members = Array.isArray(thesis.members) ? thesis.members : [];
        const studentCode = String(session && session.student_code || '').toUpperCase();
        const student = members.find(member =>
            String(member.student_code || '').toUpperCase() === studentCode
        ) || members[0] || {};
        const coauthor = members.find(member => member !== student) || {};
        const modality = String(thesis.modality || (members.length > 1 ? 'GRUPAL' : 'INDIVIDUAL')).toUpperCase();
        const isGroup = modality === 'GRUPAL';

        return `<div class="stack mb-5" aria-label="Datos de la solicitud">
            <div class="field">
                <label for="stageReqTitle" class="label">Título propuesto de la tesis *</label>
                <input type="text" id="stageReqTitle" class="input" value="${esc(thesis.title || '')}"
                       maxlength="255" required ${canEdit ? '' : 'readonly'}>
            </div>
            <div class="form-grid">
                <div class="field">
                    <label for="stageReqStudentCode" class="label">Código universitario *</label>
                    <input type="text" id="stageReqStudentCode" class="input bg-slate-100 text-slate-500"
                           value="${esc(student.student_code || studentCode)}" readonly>
                </div>
                <div class="field">
                    <label for="stageReqSchool" class="label">Escuela profesional</label>
                    <input type="text" id="stageReqSchool" class="input bg-slate-100 text-slate-500"
                           value="${esc(student.school || '')}" readonly>
                </div>
            </div>
            <div class="field">
                <span class="label">Modalidad de presentación *</span>
                <div class="grid sm:grid-cols-2 gap-3">
                    <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 ${!isGroup ? 'border-[#15803d] bg-[#f0fdf4]' : ''}">
                        <input type="radio" name="stageReqModality" value="INDIVIDUAL" class="mt-1"
                               ${!isGroup ? 'checked' : ''} disabled>
                        <span class="min-w-0">
                            <span class="block text-sm font-semibold text-slate-900">Individual</span>
                            <span class="block text-xs text-slate-500">Un solo tesista</span>
                        </span>
                    </label>
                    <label class="flex items-start gap-3 p-3 rounded-lg border border-slate-300 ${isGroup ? 'border-[#15803d] bg-[#f0fdf4]' : ''}">
                        <input type="radio" name="stageReqModality" value="GRUPAL" class="mt-1"
                               ${isGroup ? 'checked' : ''} disabled>
                        <span class="min-w-0">
                            <span class="block text-sm font-semibold text-slate-900">Grupal</span>
                            <span class="block text-xs text-slate-500">Dos tesistas</span>
                        </span>
                    </label>
                </div>
            </div>
            ${isGroup ? `<div class="rounded-lg border border-[#bbf7d0] bg-[#f0fdf4]/40 p-4 stack">
                <p class="text-sm font-semibold text-slate-900">Datos del segundo tesista</p>
                <div class="form-grid">
                    <div class="field">
                        <label for="stageReqCoauthorCode" class="label">Código universitario del segundo tesista *</label>
                        <input type="text" id="stageReqCoauthorCode" class="input"
                               value="${esc(coauthor.student_code || '')}" readonly>
                    </div>
                    <div class="field">
                        <label for="stageReqCoauthorName" class="label">Nombre del segundo tesista</label>
                        <input type="text" id="stageReqCoauthorName" class="input bg-slate-100 text-slate-500"
                               value="${esc(coauthor.name || '')}" readonly>
                    </div>
                </div>
            </div>` : ''}
        </div>`;
    }

    /** Muestra un resumen y abre la solicitud modal con todos los requisitos. */
    function uploadFieldsHtml(stageCode, documents, options) {
        const opts = options || {};
        const fields = configuredFields(stageCode, opts);
        const byType = latestByType(documents);
        const stageStatus = String(opts.stageStatus || '').trim().toLowerCase();
        const canUpload = opts.canUpload !== undefined
            ? !!opts.canUpload
            : (stageStatus === 'en_proceso' || stageStatus === 'observado');
        const ctx = { stageStatus, canUpload };
        const allDocs = Array.isArray(documents) ? documents : [];
        const configuredTypes = new Set(fields.map(f => normalizeType(f.type)));
        const allStageTypes = new Set(Object.values(STAGES).flatMap(stage =>
            stage.map(field => normalizeType(field.type))
        ));
        const legacyTypes = new Set(['PDF_TESIS', 'WORD_TESIS']);

        const docForField = (field) => {
            const type = normalizeType(field.type);
            if (byType.has(type)) return byType.get(type);
            if (type === 'PROYECTO') {
                return byType.get('PDF_TESIS') || byType.get('WORD_TESIS') || null;
            }
            return null;
        };

        const extras = allDocs.filter((doc) => {
            const type = normalizeType(doc.type);
            if (configuredTypes.has(type)) return false;
            if (allStageTypes.has(type)) return false;
            if (legacyTypes.has(type)) return false;
            return true;
        });

        if (!fields.length && !extras.length) return '';

        const requiredFields = fields.filter(f => !f.optional);
        const uploadedCount = requiredFields.filter(f => !!docForField(f)).length;
        const rows = fields.map(f => docRowHtml(f, docForField(f), ctx)).join('');
        const extrasHtml = extras.map(extraDocRowHtml).join('');
        const requestKey = String(opts.requestKey || stageCode);
        const stageLabel = STAGE_LABELS[stageCode] || stageCode;
        const footerHtml = opts.footerHtml || '';
        const canWithdraw = stageStatus === 'en_revision' && opts.thesisId && opts.stageId;

        return `<div class="doc-upload-block" data-stage-request-root data-request-key="${esc(requestKey)}">
            <div class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex min-w-0 items-center gap-3">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#14532d]">
                        <i data-lucide="folder-open" class="w-5 h-5"></i>
                    </span>
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-slate-800">Solicitud de documentos</p>
                        <p class="text-xs text-slate-500">${esc(stageLabel)} · ${uploadedCount}/${requiredFields.length} requisitos obligatorios cargados</p>
                    </div>
                </div>
                <button type="button" class="btn btn-primary shrink-0" data-open-stage-request>
                    <i data-lucide="folder-open" class="w-4 h-4"></i>
                    <span>Ver / editar solicitud</span>
                </button>
            </div>
            <dialog data-stage-request-modal data-request-key="${esc(requestKey)}"
                    aria-labelledby="stage-request-title-${esc(requestKey)}" class="stage-request-dialog">
                <div class="p-5 sm:p-6">
                    <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                        <div>
                            <h2 id="stage-request-title-${esc(requestKey)}" class="text-lg font-bold text-slate-900">Solicitud de documentos</h2>
                            <p class="mt-1 text-sm text-slate-500">${esc(stageLabel)}</p>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm shrink-0" data-close-stage-request aria-label="Cerrar solicitud">
                            <i data-lucide="x" class="w-4 h-4"></i>
                        </button>
                    </div>
                    <p class="mb-4 text-sm text-slate-600">Selecciona los archivos solicitados para esta etapa. El formato y el estado de cada requisito se muestran en la tabla.</p>
                    ${canWithdraw ? `<div class="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        La solicitud está en revisión. Retira el envío para editar el título o reemplazar documentos.
                    </div>` : ''}
                    <form data-stage-request-form data-request-key="${esc(requestKey)}" data-stage-code="${esc(stageCode)}"
                          data-thesis-id="${esc(opts.thesisId || '')}" data-stage-id="${esc(opts.stageId || '')}">
                        ${requestDetailsHtml(opts.thesis, opts.session, canUpload)}
                        <div class="stage-request-table-wrap" tabindex="0" role="region"
                             aria-label="Documentos requeridos para esta etapa">
                            <table class="stage-request-table">
                                <thead>
                                    <tr>
                                        <th>Archivo requerido</th>
                                        <th>Estado</th>
                                        <th>Archivo actual</th>
                                        <th>Nuevo archivo</th>
                                    </tr>
                                </thead>
                                <tbody>${rows}${extrasHtml}</tbody>
                            </table>
                        </div>
                        <div class="mt-5 flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <div class="flex flex-wrap items-center gap-2">
                                ${canWithdraw ? `<button type="button" class="btn btn-outline" data-reopen-stage-request>
                                    <i data-lucide="rotate-ccw" class="w-4 h-4"></i><span>Retirar envío y editar</span>
                                </button>` : ''}
                                ${canUpload && opts.thesis && opts.thesisId ? `<button type="button" class="btn btn-outline" data-save-request-details>
                                    <i data-lucide="save" class="w-4 h-4"></i><span>Guardar cambios</span>
                                </button>` : ''}
                                ${canUpload ? `<button type="submit" class="btn btn-outline" data-save-stage-request>
                                    <i data-lucide="save" class="w-4 h-4"></i><span>Guardar archivos</span>
                                </button>` : ''}
                                ${footerHtml}
                            </div>
                            <button type="button" class="btn btn-outline" data-close-stage-request>Cerrar solicitud</button>
                        </div>
                    </form>
                </div>
            </dialog>
        </div>`;
    }

    async function submitRequestForm(form, uploadFile, afterUpload) {
        const inputs = Array.from(form.querySelectorAll('[data-request-file]'))
            .filter(input => input.files && input.files[0]);
        if (!inputs.length) {
            window.UI.notify('Seleccione al menos un archivo para guardar.', 'warning');
            return;
        }

        for (const input of inputs) {
            const result = validateFile(form.dataset.stageCode, input.dataset.docType, input.files[0]);
            if (!result.ok) {
                window.UI.notify(result.error, 'error');
                return;
            }
        }

        if (typeof uploadFile !== 'function') {
            window.UI.notify('No se pudo preparar la carga de archivos.', 'error');
            return;
        }

        const requestKey = form.dataset.requestKey;
        const requestWasOpen = !!form.closest('[data-stage-request-modal]')?.open;
        const saveButton = form.querySelector('[data-save-stage-request]');
        window.UI.setLoading(saveButton, true, 'Guardando…');
        let uploadedCount = 0;
        let errorMessage = '';

        try {
            for (const input of inputs) {
                const file = input.files[0];
                const result = await uploadFile(file, input.dataset.docType);
                if (result && result.error) {
                    errorMessage = result.error;
                    break;
                }
                uploadedCount += 1;
            }
        } catch (error) {
            errorMessage = error && error.message ? error.message : 'No se pudieron guardar los archivos.';
        }

        try {
            if (uploadedCount && typeof afterUpload === 'function') await afterUpload();
        } catch (error) {
            errorMessage = error && error.message ? error.message : 'Los archivos se guardaron, pero no se pudo actualizar la solicitud.';
        } finally {
            if (requestWasOpen && requestKey) openRequest(requestKey);
            window.UI.setLoading(saveButton, false);
        }

        if (errorMessage) {
            const message = uploadedCount
                ? `${uploadedCount} archivo(s) guardado(s). No se completó el resto: ${errorMessage}`
                : errorMessage;
            window.UI.notify(message, 'error');
            return;
        }
        window.UI.notify(uploadedCount === 1 ? 'Archivo guardado correctamente.' : `${uploadedCount} archivos guardados correctamente.`, 'success');
    }

    async function saveRequestDetails(form, afterSave) {
        const titleInput = form.querySelector('#stageReqTitle');
        const thesisId = form.dataset.thesisId;
        const title = titleInput ? titleInput.value.trim() : '';
        const saveButton = form.querySelector('[data-save-request-details]');
        if (!thesisId || !title) {
            window.UI.notify('Ingrese el título de la tesis.', 'error');
            return;
        }

        window.UI.setLoading(saveButton, true, 'Guardando…');
        let saved = false;
        try {
            const result = await window.api.put(`/theses/${encodeURIComponent(thesisId)}`, { title });
            if (!result || result.error) {
                window.UI.notify(`No se pudo guardar el título: ${(result && result.error) || 'respuesta inválida'}`, 'error');
                return;
            }
            saved = true;
        } catch (error) {
            window.UI.notify(error && error.message ? error.message : 'No se pudo guardar el título.', 'error');
        } finally {
            window.UI.setLoading(saveButton, false);
        }
        if (!saved) return;
        window.UI.notify('Título de la solicitud actualizado.', 'success');
        if (typeof afterSave === 'function') {
            try {
                await afterSave();
            } catch (error) {
                window.UI.notify('El título se guardó, pero no se pudo actualizar la vista.', 'error');
            }
        }
    }

    async function reopenStageRequest(form, afterReopen) {
        const thesisId = form.dataset.thesisId;
        const stageId = form.dataset.stageId;
        if (!thesisId || !stageId) {
            window.UI.notify('No se pudo identificar la etapa para reabrir la solicitud.', 'error');
            return;
        }
        if (!window.confirm('Retirar esta etapa de revisión y habilitar la edición de la solicitud?')) return;

        const button = form.querySelector('[data-reopen-stage-request]');
        window.UI.setLoading(button, true, 'Reabriendo…');
        let reopened = false;
        try {
            const result = await window.api.post(
                `/stages/thesis/${encodeURIComponent(thesisId)}/stages/${encodeURIComponent(stageId)}/withdraw`,
                {}
            );
            if (!result || result.error) {
                window.UI.notify(`No se pudo reabrir la solicitud: ${(result && result.error) || 'respuesta inválida'}`, 'error');
                return;
            }
            reopened = true;
        } catch (error) {
            window.UI.notify(error && error.message ? error.message : 'No se pudo reabrir la solicitud.', 'error');
        } finally {
            window.UI.setLoading(button, false);
        }

        if (!reopened) return;
        window.UI.notify('Solicitud reabierta para editar.', 'success');
        try {
            if (typeof afterReopen === 'function') await afterReopen();
            openRequest(form.dataset.requestKey);
        } catch (error) {
            window.UI.notify('La solicitud se reabrió, pero no se pudo actualizar la vista.', 'error');
        }
    }

    const boundUploadRoots = new WeakSet();

    function bindUploadForms(root, uploadFileForForm, afterUpload) {
        if (!root || boundUploadRoots.has(root)) return;
        boundUploadRoots.add(root);
        root.addEventListener('click', (event) => {
            const reopenButton = event.target.closest('[data-reopen-stage-request]');
            if (reopenButton) {
                const form = reopenButton.closest('[data-stage-request-form]');
                if (form) reopenStageRequest(form, afterUpload);
                return;
            }
            const saveButton = event.target.closest('[data-save-request-details]');
            if (!saveButton) return;
            const form = saveButton.closest('[data-stage-request-form]');
            if (form) saveRequestDetails(form, afterUpload);
        });
        root.addEventListener('submit', (event) => {
            const form = event.target.closest('[data-stage-request-form]');
            if (!form) return;
            event.preventDefault();
            return submitRequestForm(form, uploadFileForForm(form), afterUpload);
        });
    }

    document.addEventListener('change', (event) => {
        const input = event.target.closest('[data-request-file]');
        if (!input) return;
        const label = input.closest('tr')?.querySelector('[data-selected-file-name]');
        if (label) {
            label.textContent = input.files && input.files[0]
                ? input.files[0].name
                : 'Sin archivo nuevo seleccionado';
        }
    });

    function openRequest(requestKey) {
        const dialog = Array.from(document.querySelectorAll('[data-stage-request-modal]'))
            .find(item => item.dataset.requestKey === String(requestKey));
        if (!dialog) return false;
        if (!dialog.open) dialog.showModal();
        return true;
    }

    document.addEventListener('click', (event) => {
        const openButton = event.target.closest('[data-open-stage-request]');
        if (openButton) {
            const request = openButton.closest('[data-stage-request-root]');
            if (request) openRequest(request.dataset.requestKey);
            return;
        }

        const closeButton = event.target.closest('[data-close-stage-request]');
        if (closeButton) {
            const dialog = closeButton.closest('[data-stage-request-modal]');
            if (dialog && dialog.open) dialog.close();
            return;
        }

        const dialog = event.target.closest('[data-stage-request-modal]');
        if (dialog && event.target === dialog) dialog.close();
    });

    function deadlineHtml(deadline) {
        if (!deadline || !deadline.state) return '';
        const days = Number(deadline.remaining_days || 0);
        const overdue = Number(deadline.overdue_days || 0);
        let tone = 'border-emerald-200 bg-emerald-50 text-emerald-800';
        let message = `Plazo normativo de ${deadline.plazo_dias_habiles || 15} días hábiles · quedan ${days} días hábiles.`;
        if (deadline.state === 'POR_VENCER') {
            tone = 'border-amber-200 bg-amber-50 text-amber-800';
            message = `Por vencer: quedan ${days} días hábiles del plazo de ${deadline.plazo_dias_habiles || 15}.`;
        } else if (deadline.state === 'VENCIDO') {
            tone = 'border-rose-200 bg-rose-50 text-rose-800';
            message = `Plazo vencido hace ${overdue} días hábiles. Regularice su situación con Secretaría.`;
        }
        return `<div class="mb-4 rounded-xl border ${tone} p-3 text-xs flex items-start gap-2">
            <i data-lucide="calendar-clock" class="w-4 h-4 shrink-0 mt-0.5"></i>
            <span><strong>${message}</strong><br>
            <span class="opacity-80">Vencimiento: ${window.UI.escapeHTML(deadline.due_date || '—')} ·
            ${window.UI.escapeHTML(deadline.stage || '')}</span></span>
        </div>`;
    }

    window.StageDocuments = {
        MAX_BYTES,
        STAGES,
        field,
        validateFile,
        missingForStage,
        uploadFieldsHtml,
        bindUploadForms,
        openRequest,
        deadlineHtml,
        hintFor(docType, stageCode) {
            const f = field(stageCode, docType);
            return f ? f.hint : 'PDF, DOC o DOCX · Máx. 20 MB';
        },
    };
})(window);
