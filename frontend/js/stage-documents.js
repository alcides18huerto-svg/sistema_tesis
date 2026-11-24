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
    const STAGES = {
        PROYECTO: [
            { type: 'SOLICITUD_PROYECTO', label: 'Solicitud de revisión del proyecto', ...OFIMATICA },
            { type: 'CARTA_APROBACION', label: 'Carta de aceptación del asesor', ...OFIMATICA },
            { type: 'BOLETA_PAGO', label: 'Recibo de pago', ...OFIMATICA },
            { type: 'CONFORMIDAD_ASESOR', label: 'Informe de conformidad del asesor', ...OFIMATICA },
            { type: 'PROYECTO', label: 'Proyecto de tesis (PDF o Word)', ...OFIMATICA },
            { type: 'PROYECTO_CORREGIDO', label: 'Proyecto corregido', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        BORRADOR: [
            { type: 'CONFORMIDAD_ASESOR', label: 'Informe de conformidad del asesor', ...OFIMATICA },
            { type: 'BORRADOR', label: 'Borrador de tesis completo', ...OFIMATICA },
            { type: 'REPORTE_SIMILITUD', label: 'Reporte de similitud (Turnitin)', ...PDF },
            { type: 'CONSTANCIA_SIMILITUD', label: 'Constancia de similitud', ...OFIMATICA },
            { type: 'SOLICITUD_REVISION', label: 'Solicitud de revisión del borrador', ...OFIMATICA },
            { type: 'BORRADOR_CORREGIDO', label: 'Borrador corregido', when: 'observado', ...OFIMATICA },
            { type: 'MATRIZ_LEVANTAMIENTO', label: 'Matriz de levantamiento de observaciones', when: 'observado', ...OFIMATICA },
        ],
        SUSTENTACION: [
            { type: 'TESIS_FINAL', label: 'Tesis final aprobada', ...PDF },
            { type: 'SOLICITUD_SUSTENTACION', label: 'Solicitud de fecha y hora', ...OFIMATICA },
            { type: 'RECIBO_SUSTENTACION', label: 'Recibo de sustentación', ...OFIMATICA },
            { type: 'CONSTANCIA_NO_ADEUDO', label: 'Constancia de no adeudo', ...OFIMATICA },
            { type: 'DIAPOSITIVAS', label: 'Diapositivas de sustentación', ...PDF },
        ],
    };

    function field(stageCode, docType) {
        return (STAGES[stageCode] || []).find(f => f.type === docType) || null;
    }

    function validateFile(stageCode, docType, file) {
        if (!file) return { ok: false, error: 'Seleccione un archivo.' };
        const cfg = field(stageCode, docType);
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
            (Array.isArray(documents) ? documents : []).map(d => (d.type || '').toUpperCase())
        );
        const requeridos = (STAGES[stageCode] || []).filter(f =>
            !f.when || (f.when === 'observado' && opts.observado)
        );
        return requeridos
            .filter(f => !presentes.has(f.type))
            .map(f => f.label);
    }

    function uploadFieldsHtml(stageCode, documents, options) {
        const opts = options || {};
        const presentes = new Set(
            (Array.isArray(documents) ? documents : []).map(d => (d.type || '').toUpperCase())
        );
        const campos = (STAGES[stageCode] || []).filter(f =>
            !f.when || (f.when === 'observado' && opts.observado)
        );
        if (!campos.length) return '';
        return `<div class="mt-5 border-t border-slate-200 pt-4">
            <p class="eyebrow mb-3">Documentos exigidos para esta etapa</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${campos.map(f => {
                const subido = presentes.has(f.type);
                return `<label class="dropzone ${subido ? 'border-emerald-300 bg-emerald-50/50' : ''}">
                    <span class="dropzone-icon"><i data-lucide="${subido ? 'check-circle-2' : 'upload-cloud'}" class="w-5 h-5 ${subido ? 'text-emerald-600' : ''}"></i></span>
                    <span class="dropzone-title">${window.UI.escapeHTML(f.label)}</span>
                    <span class="dropzone-hint">${window.UI.escapeHTML(f.hint)}</span>
                    ${subido ? '<span class="badge badge-success text-[10px]">Subido</span>' : ''}
                    <input type="file" accept="${f.extensions.join(',')}" data-file-input data-doc-type="${f.type}">
                </label>`;
            }).join('')}
            </div>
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
