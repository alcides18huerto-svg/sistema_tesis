/**
 * mensajes.js — Panel de mensajes/notificaciones del tesista.
 * Se muestra dentro de cada etapa (Proyecto, Borrador y Sustentación).
 * Usa el endpoint GET /api/notifications/ y PUT /api/notifications/read-all.
 */
(function (window) {
    'use strict';

    const LIST_ID = 'etapaMessagesList';

    function esc(value) {
        if (window.UI && typeof UI.escapeHTML === 'function') return UI.escapeHTML(value ?? '');
        return String(value ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
        }[c]));
    }

    function render(items) {
        const list = document.getElementById(LIST_ID);
        if (!list) return;

        if (!Array.isArray(items) || !items.length) {
            list.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">No tienes mensajes registrados.</p>';
            return;
        }

        list.innerHTML = items.map(n => `
            <div class="list-item ${n.is_read ? '' : 'bg-emerald-50/60 rounded-lg'}">
                <i data-lucide="${n.is_read ? 'mail' : 'mail-unread'}" class="w-4 h-4 shrink-0 text-slate-400"></i>
                <div class="min-w-0 flex-1">
                    <p class="text-xs text-slate-700 leading-relaxed">${esc(n.message)}</p>
                    <p class="text-[10px] text-slate-400 mt-0.5">${esc(n.created_at || '')}</p>
                </div>
                ${n.is_read
                    ? '<span class="badge badge-neutral shrink-0">Leído</span>'
                    : '<span class="badge badge-primary shrink-0">Nuevo</span>'}
            </div>`).join('');

        if (window.UI && typeof UI.refreshIcons === 'function') UI.refreshIcons();
    }

    window.MensajesPanel = {
        async load() {
            const list = document.getElementById(LIST_ID);
            if (list) {
                list.innerHTML = '<p class="text-xs text-slate-400 text-center py-4"><span class="spinner"></span> Cargando mensajes…</p>';
            }
            const data = await api.get('/notifications/');
            render(Array.isArray(data) ? data : []);
        },

        async markAll() {
            const res = await api.put('/notifications/read-all', {});
            if (!res || res.error) {
                if (window.UI) UI.notify((res && res.error) || 'No se pudieron actualizar los mensajes.', 'error');
                return;
            }
            if (window.UI) UI.notify('Mensajes marcados como leídos.', 'success');
            this.load();
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById(LIST_ID)) window.MensajesPanel.load();
    });
})(window);
