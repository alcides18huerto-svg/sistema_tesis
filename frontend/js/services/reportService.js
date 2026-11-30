(function () {
    'use strict';
    const reportService = {
        overview() { return api.get('/reports/overview'); },
        evaluations() { return api.get('/reports/evaluations'); },
        trafficLight() { return api.get('/reports/traffic-light'); },
        kpis() { return api.get('/reports/posgrado-kpis'); },
        overdueEvaluations() { return api.get('/evaluations/overdue'); },
        auditLogs() { return api.get('/reports/audit-logs'); },
        theses() { return api.get('/theses/'); }
    };
    window.services = window.services || {};
    window.services.reports = reportService;
})();
