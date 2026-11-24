(function () {
    'use strict';
    const userService = {
        list() { return api.get('/users/'); },
        teachers() { return api.get('/users/teachers'); },
        students() { return api.get('/users/students'); },
        get(id) { return api.get(`/users/${id}`); },
        create(payload) { return api.post('/users/', payload); },
        update(id, payload) { return api.put(`/users/${id}`, payload); },
        delete(id) { return api.delete(`/users/${id}`); },
        unlock(id) { return api.post(`/users/${id}/unlock`); }
    };
    window.services = window.services || {};
    window.services.users = userService;
})();
