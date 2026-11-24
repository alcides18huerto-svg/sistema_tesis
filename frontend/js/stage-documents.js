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
            { type: 'SOLICITUD_PROYECTO', label: 'Solicitud dirigida al Decano / Director de Unidad de Investigación', ...OFIMATICA },
            { type: 'CARTA_APROBACION', label: 'Carta de aceptación del asesor', ...OFIMATICA },
            { type: 'BOLETA_PAGO', label: 'Comprobante de pago por derecho de inscripción de proyecto', ...OFIMATICA },
            { type: 'CONFORMIDAD_ASESOR', label: 'Informe de conformidad del asesor', ...OFIMATICA },
            { type: 'PROYECTO', label: 'Proyecto de tesis (PDF o Word)', ...OFIMATICA, hint: 'PDF/Word con planteamiento, marco teórico, hipótesis, metodología, cronograma y presupuesto' },
            { type: 'PROYECTO_CORREGIDO', label: 'Proyecto corregido', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz o carta de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        BORRADOR: [
            { type: 'CONFORMIDAD_ASESOR', label: 'Informe favorable / carta de conformidad del asesor', ...OFIMATICA },
            { type: 'BORRADOR', label: 'Borrador completo de la tesis', ...OFIMATICA, hint: 'Incluye resultados, discusión, conclusiones y recomendaciones' },
            { type: 'REPORTE_SIMILITUD', label: 'Reporte de similitud (Turnitin < 20 %–25 %)', ...PDF },
            { type: 'CONSTANCIA_SIMILITUD', label: 'Constancia de similitud', ...OFIMATICA },
            { type: 'CONSTANCIA_INSTRUMENTOS', label: 'Constancia de validación de instrumentos / recolección de datos', ...OFIMATICA },
            { type: 'SOLICITUD_REVISION', label: 'Solicitud de revisión del borrador', ...OFIMATICA },
            { type: 'BORRADOR_CORREGIDO', label: 'Borrador corregido con levantamiento de observaciones', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz o carta de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        SUSTENTACION: [
            { type: 'TESIS_FINAL', label: 'Versión definitiva aprobada', ...PDF, hint: 'PDF final con firmas y hojas preliminares completas' },
            { type: 'SOLICITUD_SUSTENTACION', label: 'Solicitud de fecha y hora de sustentación', ...OFIMATICA },
            { type: 'RECIBO_SUSTENTACION', label: 'Recibo de pago por derecho de sustentación', ...OFIMATICA },
            { type: 'CONSTANCIA_NO_ADEUDO', label: 'Constancia de no adeudo (biblioteca / laboratorios)', ...OFIMATICA },
            { type: 'CERTIFICADO_IDIOMA', label: 'Certificado de idiomas / ofimática (si aplica)', optional: true, ...OFIMATICA },
            { type: 'DIAPOSITIVAS', label: 'Diapositivas de exposición (opcional)', optional: true, ...PDF },
        ],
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
            return { label: 'Cargado', badge: 'badge-success', icon: 'check-circle-2', tone: 'is-uploaded' };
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

    function docCardHtml(field, doc, ctx) {
        const conditional = field.when === 'observado';
        const optional = !!field.optional;
        const status = docStatus(doc, ctx.stageStatus, conditional);
        const canUpload = !!ctx.canUpload;
        const uploadLabel = doc ? 'Reemplazar' : 'Subir archivo';
        const lockText = ctx.stageStatus === 'en_revision'
            ? 'Carga cerrada durante revisión'
            : 'Etapa cerrada';

        const action = canUpload
            ? `<label class="btn btn-outline btn-sm doc-card-upload">
                    <i data-lucide="${doc ? 'refresh-cw' : 'upload'}" class="w-3.5 h-3.5"></i>
                    <span>${uploadLabel}</span>
                    <input type="file" accept="${field.extensions.join(',')}"
                           data-file-input data-doc-type="${esc(field.type)}">
               </label>`
            : `<span class="doc-card-locked"><i data-lucide="lock" class="w-3 h-3"></i>${lockText}</span>`;

        return `<article class="doc-card ${status.tone}" data-doc-card data-doc-type="${esc(field.type)}">
            <div class="doc-card-top">
                <span class="doc-card-icon">
                    <i data-lucide="${status.icon}" class="w-4 h-4"></i>
                </span>
                <div class="doc-card-info">
                    <p class="doc-card-title">
                        ${esc(field.label)}
                        ${conditional ? '<span class="doc-card-flag">Tras observación</span>' : ''}
                    </p>
                    <p class="doc-card-hint">${esc(field.hint)}</p>
                </div>
                <span class="badge ${status.badge} doc-card-badge">${esc(status.label)}</span>
            </div>
            ${fileRowHtml(doc)}
            <div class="doc-card-actions">
                <span class="doc-card-req">${conditional ? 'Condicional' : optional ? 'Opcional' : 'Obligatorio'}</span>
                ${action}
            </div>
        </article>`;
    }

    function extraDocCardHtml(doc) {
        return `<article class="doc-card is-uploaded">
            <div class="doc-card-top">
                <span class="doc-card-icon"><i data-lucide="file-text" class="w-4 h-4"></i></span>
                <div class="doc-card-info">
                    <p class="doc-card-title">${esc(doc.type || 'Documento adicional')}</p>
                    <p class="doc-card-hint">Archivo adicional del expediente</p>
                </div>
                <span class="badge badge-success doc-card-badge">Cargado</span>
            </div>
            ${fileRowHtml(doc)}
        </article>`;
    }

    /**
     * Rejilla de tarjetas pequeñas, una por requisito documental.
     * Muestra nombre del requisito, formatos permitidos, archivo cargado y
     * estado de subida/revisión. Sustituye al formulario único gigante.
     */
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
        const hasProjectField = configuredTypes.has('PROYECTO');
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
            if (hasProjectField && legacyTypes.has(type)) return false;
            return true;
        });

        if (!fields.length && !extras.length) return '';

        const uploadedCount = fields.filter(f => !!docForField(f)).length;
        const cards = fields.map(f => docCardHtml(f, docForField(f), ctx)).join('');
        const extrasHtml = extras.map(extraDocCardHtml).join('');

        return `<div class="doc-upload-block">
            <div class="doc-upload-head">
                <div class="min-w-0">
                    <p class="eyebrow">Documentos de esta etapa</p>
                    <p class="doc-upload-sub">
                        Un archivo por requisito. El formato permitido y el estado se muestran en cada tarjeta.
                    </p>
                </div>
                <span class="badge ${uploadedCount === fields.length ? 'badge-success' : 'badge-neutral'}">
                    ${uploadedCount}/${fields.length} cargados
                </span>
            </div>
            <div class="doc-grid">${cards}${extrasHtml}</div>
        </div>`;
    }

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
        deadlineHtml,
        hintFor(docType, stageCode) {
            const f = field(stageCode, docType);
            return f ? f.hint : 'PDF, DOC o DOCX · Máx. 20 MB';
        },
    };
})(window);
