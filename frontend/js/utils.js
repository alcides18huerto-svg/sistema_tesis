/**
 * Utilidades Generales de Formato y Fechas
 */
const utils = {
    formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    },

    formatDateTime(dateStr) {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    },

    getTrafficLightBadge(remainingDays) {
        if (remainingDays <= 0) {
            return '<span style="color:var(--color-danger); font-weight:bold;">🔴 Vencido</span>';
        } else if (remainingDays <= 2) {
            return `<span style="color:var(--color-danger); font-weight:bold;">🔴 Crítico (${remainingDays} d)</span>`;
        } else if (remainingDays <= 5) {
            return `<span style="color:var(--color-warning); font-weight:bold;">🟡 Alerta (${remainingDays} d)</span>`;
        } else {
            return `<span style="color:var(--color-success); font-weight:bold;">🟢 En Plazo (${remainingDays} d)</span>`;
        }
    }
};
