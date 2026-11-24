(function () {
    'use strict';
    const thesisService = {
        get(id) { return api.get(`/theses/${id}`); },
        // La ruta de Flask es '/api/theses/' (con barra final): sin ella
        // devuelve 308 y el proxy no puede reenviar el Location al navegador.
        list(params = '') { return api.get(`/theses/${params ? `?${params}` : ''}`); },
        myTheses() { return api.get('/theses/my'); },
        update(id, body) { return api.put(`/theses/${id}`, body); }
    };
    window.services = window.services || {};
    window.services.theses = thesisService;
})();
