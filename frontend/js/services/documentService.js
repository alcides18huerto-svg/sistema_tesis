(function () {
    'use strict';
    const documentService = {
        getBlob(documentId, opts = {}) {
            const suffix = opts.download ? '?download=1' : '';
            return api.getBlob(`/documents/file/${documentId}${suffix}`);
        },
        upload(thesisId, file, { name, type } = {}) {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('thesis_id', thesisId);
            fd.append('name', name || file.name);
            fd.append('type', type || 'PDF_TESIS');
            return api.post('/documents/upload', fd);
        },
        uploadToStage(thesisId, stageId, file, meta = {}) {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('name', meta.name || file.name || 'documento');
            if (meta.type) fd.append('type', meta.type);
            return api.post(`/stages/thesis/${thesisId}/stages/${stageId}/documents`, fd);
        }
    };
    window.services = window.services || {};
    window.services.documents = documentService;
})();
