(function () {
    'use strict';
    const stageService = {
        getThesisStages(thesisId) { return api.get(`/stages/thesis/${thesisId}`); },
        uploadDocument(thesisId, stageId, file, meta = {}) {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('name', meta.name || file.name || 'documento');
            if (meta.type) fd.append('type', meta.type);
            return api.post(`/stages/thesis/${thesisId}/stages/${stageId}/documents`, fd);
        },
        submit(thesisId, stageId, body = {}) { return api.post(`/stages/thesis/${thesisId}/stages/${stageId}/submit`, body); },
        review(thesisId, stageId, body) { return api.post(`/stages/thesis/${thesisId}/stages/${stageId}/review`, body); },
        validate(thesisId, stageId, body = {}) { return api.post(`/stages/thesis/${thesisId}/stages/${stageId}/secretaria-validate`, body); }
    };
    window.services = window.services || {};
    window.services.stages = stageService;
})();
