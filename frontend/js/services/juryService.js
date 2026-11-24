(function () {
    'use strict';
    const juryService = {
        list() { return api.get('/juries/'); },
        suggestion() { return api.get('/juries/committee-suggestion'); },
        assign(thesisId, juries) { return api.post(`/theses/${thesisId}/assign-jury`, { juries }); },
        byThesis(thesisId) { return api.get(`/juries/thesis/${thesisId}`); }
    };
    window.services = window.services || {};
    window.services.juries = juryService;
})();
