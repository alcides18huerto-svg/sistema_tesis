(function () {
    'use strict';
    const juryService = {
        suggestion() { return api.get('/juries/committee-suggestion'); },
        assign(thesisId, juries) { return api.post(`/theses/${thesisId}/assign-jury`, { juries }); },
        byThesis(thesisId) { return api.get(`/juries/thesis/${thesisId}`); },
        availableTeachers() { return api.get('/juries/available-teachers'); },
        accept(juryId) { return api.post(`/juries/${juryId}/accept`, {}); },
        reject(juryId) { return api.post(`/juries/${juryId}/reject`, {}); },
        activateAccesitario(juryId, payload) { return api.post(`/juries/${juryId}/activate-accesitario`, payload); },
        reassign(juryId, teacherId) { return api.put(`/juries/${juryId}/reassign`, { teacher_id: teacherId }); }
    };
    window.services = window.services || {};
    window.services.juries = juryService;
})();
