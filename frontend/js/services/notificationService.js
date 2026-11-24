(function () {
    'use strict';
    const notificationService = {
        count() { return api.get('/notifications/count'); },
        list() { return api.get('/notifications/'); },
        markRead(id) { return api.put(`/notifications/${id}/read`); },
        markAllRead() { return api.put('/notifications/read-all'); }
    };
    window.services = window.services || {};
    window.services.notifications = notificationService;
})();
