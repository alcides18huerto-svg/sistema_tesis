/**
 * Panel de notificaciones del sistema
 * Consume API /api/notifications y muestra campana con contador
 */

const NotificationsPanel = {
    host: null,
    panel: null,
    bell: null,
    countEl: null,
    listEl: null,
    isOpen: false,
    pollInterval: null,

    init() {
        this.injectUI();
        this.attachEvents();
        this.refresh();
        // Actualizar cada 15 segundos
        if (!this.pollInterval) {
            this.pollInterval = setInterval(() => this.refresh(), 15000);
        }
    },

    injectUI() {
        const navbarRight = document.querySelector('header .shrink-0.flex');
        if (!navbarRight) return;

        if (navbarRight.querySelector('#notif-bell')) return;

        const bellWrap = document.createElement('div');
        bellWrap.id = 'notif-bell';
        bellWrap.className = 'relative inline-flex';
        bellWrap.innerHTML = `
            <button type="button" id="notif-button" class="btn btn-outline btn-sm relative"
                    aria-label="Notificaciones" title="Notificaciones">
                <i data-lucide="bell" width="16" height="16"></i>
                <span id="notif-count"
                      class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] rounded-full
                             bg-red-600 text-white text-[10px] font-bold flex items-center justify-center
                             px-0.5 hidden">0</span>
            </button>
            <div id="notif-panel"
                 class="hidden absolute right-0 top-full mt-2 w-80 sm:w-96 max-h-[70vh] overflow-hidden
                        bg-white border border-slate-200 rounded-lg shadow-lg z-[50] flex flex-col">
                <div class="px-3 py-2 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
                    <div class="flex items-center gap-2">
                        <i data-lucide="bell" width="14" height="14"></i>
                        <span class="text-sm font-semibold text-slate-800">Notificaciones</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="notif-mark-all" class="btn btn-ghost btn-xs text-xs"
                                title="Marcar todas como leídas">Marcar todas</button>
                    </div>
                </div>
                <div id="notif-list" class="flex-1 overflow-y-auto divide-y divide-slate-100">
                    <p class="text-muted text-center py-6 text-xs">Cargando notificaciones…</p>
                </div>
                <div class="px-3 py-1.5 border-t border-slate-200 text-center bg-slate-50/70">
                    <span class="text-[10px] text-muted">Se actualizan automáticamente cada 15s</span>
                </div>
            </div>
        `;

        navbarRight.insertBefore(bellWrap, navbarRight.querySelector('a[href*="logout"]'));
        if (typeof UI !== 'undefined' && UI.refreshIcons) UI.refreshIcons();
    },

    attachEvents() {
        document.body.addEventListener('click', (e) => {
            const bell = document.getElementById('notif-bell');
            if (!bell) return;
            if (!bell.contains(e.target)) {
                this.close();
            }
        });

        document.addEventListener('click', (e) => {
            if (e.target.closest('#notif-button')) {
                e.preventDefault();
                this.toggle();
            }
            if (e.target.closest('#notif-mark-all')) {
                e.preventDefault();
                this.markAllRead();
            }
            const markBtn = e.target.closest('[data-notif-mark]');
            if (markBtn) {
                e.preventDefault();
                const id = markBtn.dataset.notifId;
                this.markRead(id, markBtn);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.close();
        });
    },

    async refresh() {
        if (typeof api === 'undefined') return;
        const [countRes, listRes] = await Promise.all([
            api.get('/notifications/count'),
            api.get('/notifications/')
        ]);

        if (countRes && countRes.unread_count !== undefined) {
            this.setCount(countRes.unread_count);
        }
        if (Array.isArray(listRes)) {
            this.renderList(listRes);
        } else if (listRes && Array.isArray(listRes.notifications)) {
            this.renderList(listRes.notifications);
        }
    },

    setCount(n) {
        const countEl = document.getElementById('notif-count');
        if (!countEl) return;
        const num = parseInt(n || 0, 10);
        if (num > 0) {
            countEl.textContent = num > 99 ? '99+' : num;
            countEl.classList.remove('hidden');
        } else {
            countEl.classList.add('hidden');
        }
    },

    renderList(items) {
        const listEl = document.getElementById('notif-list');
        if (!listEl) return;

        if (!items.length) {
            listEl.innerHTML = `
                <div class="py-8 px-4 flex flex-col items-center justify-center text-center gap-2">
                    <i data-lucide="bell-off" width="20" height="20" class="text-muted"></i>
                    <p class="text-sm font-medium text-slate-700">No hay notificaciones</p>
                    <p class="text-xs text-muted">Cuando recibas una notificación, aparecerá aquí.</p>
                </div>`;
            if (typeof UI !== 'undefined' && UI.refreshIcons) UI.refreshIcons();
            return;
        }

        listEl.innerHTML = items.slice(0, 50).map(n => {
            const unread = n.is_read === false || n.is_read === 0;
            return `
            <div class="px-3 py-2 hover:bg-slate-50/80 transition-colors flex items-start gap-2.5 ${unread ? 'bg-[#f0fdf4]/40' : ''}">
                <div class="mt-0.5 shrink-0">
                    <i data-lucide="${unread ? 'circle-dot' : 'check-circle-2'}"
                       width="16" height="16"
                       class="${unread ? 'text-[#14532d]' : 'text-slate-400'}"></i>
                </div>
                <div class="flex-1 min-w-0">
                    <p class="text-xs text-slate-800 leading-snug whitespace-pre-line break-words">
                        ${UI && UI.escapeHTML ? UI.escapeHTML(n.message) : String(n.message || '').replace(/[<>&]/g, '')}
                    </p>
                    <p class="mt-0.5 text-[11px] text-muted">
                        ${UI && UI.formatDateTime ? UI.formatDateTime(n.created_at) : (n.created_at || '')}
                    </p>
                </div>
                ${unread ? `
                <button type="button" data-notif-mark data-notif-id="${n.id}"
                        class="btn btn-ghost btn-xs shrink-0 self-start" title="Marcar como leída">
                    <i data-lucide="check" width="13" height="13"></i>
                </button>` : ''}
            </div>`;
        }).join('');
        if (typeof UI !== 'undefined' && UI.refreshIcons) UI.refreshIcons();
    },

    toggle() {
        const panel = document.getElementById('notif-panel');
        if (!panel) return;
        if (panel.classList.contains('hidden')) {
            this.open();
        } else {
            this.close();
        }
    },

    open() {
        const panel = document.getElementById('notif-panel');
        if (!panel) return;
        panel.classList.remove('hidden');
        this.isOpen = true;
        // Al abrir, actualiza al instante
        this.refresh();
    },

    close() {
        const panel = document.getElementById('notif-panel');
        if (!panel) return;
        panel.classList.add('hidden');
        this.isOpen = false;
    },

    async markRead(id, btn) {
        if (!id || typeof api === 'undefined') return;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span>';
        }
        await api.put(`/notifications/${id}/read`);
        this.refresh();
    },

    async markAllRead() {
        if (typeof api === 'undefined') return;
        const btn = document.getElementById('notif-mark-all');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Marcando…';
        }
        await api.put('/notifications/read-all');
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Marcar todas';
        }
        this.refresh();
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('notif-bell')) return;
    NotificationsPanel.init();
});
