/**
 * ui.js — Utilidades compartidas de interfaz (UNHEVAL)
 * ---------------------------------------------------
 * Centraliza lo que antes estaba duplicado en cada módulo: escape de HTML,
 * inicialización de iconos, notificaciones toast, badges de estado y plazo.
 *
 * Depende de: Lucide (iconos), js/api.js (datos de sesión).
 */
(function (window) {
    'use strict';

    /* ------------------------------------------------------------------ */
    /* Escape y saneado                                                    */
    /* ------------------------------------------------------------------ */

    /** Escapa una cadena para insertarla de forma segura como HTML. */
    function escapeHTML(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /** Escapa una cadena para usarla dentro de un atributo. */
    function escapeAttr(value) {
        return escapeHTML(value);
    }

    /* ------------------------------------------------------------------ */
    /* Iconos                                                             */
    /* ------------------------------------------------------------------ */

    /** Re-crea los iconos declarados con data-lucide tras pintar HTML dinámico. */
    function refreshIcons() {
        if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
            lucide.createIcons();
        }
    }

    /* ------------------------------------------------------------------ */
    /* Notificaciones                                                     */
    /* ------------------------------------------------------------------ */

    function toastHost() {
        let host = document.getElementById('toastHost');
        if (!host) {
            host = document.createElement('div');
            host.id = 'toastHost';
            host.className = 'fixed top-4 right-4 z-[100] flex-col gap-2 pointer-events-none';
            host.setAttribute('aria-live', 'polite');
            host.setAttribute('aria-atomic', 'false');
            host.setAttribute('role', 'status');
            document.body.appendChild(host);
        }
        return host;
    }

    /**
     * Muestra una notificación flotante.
     * @param {string} message  Texto a mostrar.
     * @param {'success'|'error'|'info'|'warning'} [type='info']
     * @param {number} [duration=4000]  Milisegundos visibles.
     */
    function notify(message, type, duration) {
        type = type || 'info';
        duration = duration || 4000;

        const icons = {
            success: 'check-circle-2', error: 'alert-circle', info: 'info', warning: 'alert-triangle'
        };
        const accent = {
            success: 'border-l-emerald-600',
            error:   'border-l-red-600',
            info:    'border-l-blue-600',
            warning: 'border-l-amber-500'
        }[type] || 'border-l-blue-600';

        const tone = {
            success: 'text-emerald-600',
            error:   'text-red-600',
            info:    'text-[#14532d]',
            warning: 'text-amber-500'
        }[type] || 'text-[#14532d]';

        const toast = document.createElement('div');
        toast.className = 'pointer-events-auto flex items-start gap-2.5 min-w-[16rem] max-w-sm ' +
            'px-3.5 py-3 rounded-lg bg-white border-slate-200 shadow-lg ' +
            `border-l-[3px] ${accent} animate-slide-in`;
        toast.innerHTML =
            `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0 mt-0.5 ${tone}"></i>` +
            `<span class="text-sm text-slate-700">${escapeHTML(message)}</span>`;

        toastHost().appendChild(toast);
        refreshIcons();

        setTimeout(() => {
            toast.style.transition = 'opacity .2s, transform .2s';
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(12px)';
            setTimeout(() => toast.remove(), 220);
        }, duration);
    }

    /**
     * Muestra un cuadro de confirmación y devuelve true/false.
     * @param {string} title   Título del mensaje.
     * @param {string} message Mensaje detallado.
     * @returns {boolean}
     */
    function confirm(title, message) {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-8';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-8 max-w-md w-full shadow-xl transform scale-100">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-bold">${escapeHTML(title)}</h3>
                    <button type="button" class="p-2 rounded-lg hover:bg-slate-100" onclick="document.body.removeChild(modal)">
                        <i data-lucide="x" width="20" height="20"></i>
                    </button>
                </div>
                <p class="text-slate-600 mb-6">${escapeHTML(message)}</p>
                <div class="flex gap-3">
                    <button id="confirm-yes" class="btn btn-primary flex-1">Confirmar</button>
                    <button id="confirm-no" class="btn btn-outline flex-1">Cancelar</button>
                </div>
            </div>`;
        document.body.appendChild(modal);

        return new Promise(resolve => {
            document.getElementById('confirm-yes').onclick = () => {
                document.body.removeChild(modal);
                resolve(true);
            };
            document.getElementById('confirm-no').onclick = () => {
                document.body.removeChild(modal);
                resolve(false);
            };
        });
    }

    /* ------------------------------------------------------------------ */
    /* Estados y plazos                                                   */
    /* ------------------------------------------------------------------ */

    /** Normaliza el semáforo de plazo que envía el backend. */
    function normalizeTrafficLight(trafficLight) {
        const DEFAULT = { color: 'VERDE', remaining_days: null };
        if (!trafficLight) return DEFAULT;
        if (typeof trafficLight === 'object') {
            return {
                color: trafficLight.color || DEFAULT.color,
                remaining_days: trafficLight.remaining_days ?? null
            };
        }
        return { color: trafficLight, remaining_days: null };
    }

    /**
     * Clase de badge y texto legible según los días restantes del plazo.
     * @returns {{tone:string, badge:string, label:string, progress:number}}
     */
    function deadlineState(remainingDays, totalDays) {
        const total = totalDays || 15;

        if (remainingDays === null || remainingDays === undefined) {
            return { tone: 'neutral', badge: 'badge-neutral', label: 'Sin plazo asignado', progress: 0 };
        }

        const pct = Math.max(0, Math.min(100, Math.round((remainingDays / total) * 100)));

        if (remainingDays <= 0) {
            return { tone: 'warning', badge: 'badge-warning', label: '0 días hábiles restantes', progress: 0 };
        }
        if (remainingDays <= 2) {
            return { tone: 'danger', badge: 'badge-danger', label: `Crítico · ${remainingDays} día(s)`, progress: pct };
        }
        if (remainingDays <= 5) {
            return { tone: 'warning', badge: 'badge-warning', label: `Atención · ${remainingDays} días`, progress: pct };
        }
        return { tone: 'success', badge: 'badge-success', label: `${remainingDays} días restantes`, progress: pct };
    }

    /** Presentación compartida del vencimiento resuelto por el backend.
     * Ausencia de plazo NO equivale a cero días; cero NO equivale a vencido.
     */
    function reviewDeadlineInfo(thesis) {
        const status = String((thesis && thesis.status) || '').toUpperCase();
        const light = thesis && thesis.traffic_light;
        const closed = status === 'RECHAZADO' || status === 'SUSTENTADO';
        if (closed || !light || typeof light !== 'object'
                || !Number.isFinite(light.remaining_days) || light.remaining_days < 0) {
            const reviewed = closed || status === 'APROBADO';
            return {
                hasDeadline: false, tone: reviewed ? 'success' : 'neutral',
                badge: reviewed ? 'badge-success' : 'badge-neutral',
                label: status === 'RECHAZADO' ? 'Trámite rechazado'
                    : status === 'SUSTENTADO' ? 'Sustentación finalizada'
                        : reviewed ? 'Revisado' : 'Sin plazo asignado',
                remaining: null, elapsed: null, progress: 0, overdue: false, risk: false,
            };
        }
        const configured = light.plazo_dias_habiles || light.business_days_deadline;
        const total = Number.isInteger(configured) && configured > 0 ? configured : 15;
        const remaining = light.remaining_days;
        const elapsed = Math.max(0, Math.min(total, total - remaining));
        const overdue = light.is_overdue === true || light.state === 'VENCIDO' || light.color === 'VENCIDO';
        const dueToday = !overdue && (light.is_due_today === true
            || (light.due_date && light.due_date === light.from_date));
        const lateDays = Number.isFinite(light.overdue_days) ? Math.max(0, light.overdue_days) : 0;
        const tone = overdue || remaining <= 2 ? 'danger' : remaining <= 5 ? 'warning' : 'success';
        let label;
        if (overdue) {
            label = 'Plazo vencido' + (lateDays > 0
                ? ` · ${lateDays} día${lateDays === 1 ? '' : 's'} hábil${lateDays === 1 ? '' : 'es'} de retraso` : '');
        } else if (dueToday) {
            label = 'Vence hoy';
        } else if (remaining === 0) {
            label = light.due_date
                ? `0 días hábiles restantes · límite ${light.due_date}`
                : '0 días hábiles restantes · consulte el vencimiento';
        } else {
            label = `${elapsed}/${total} días hábiles · ${remaining === 1 ? 'queda' : 'quedan'} ${remaining}`;
        }
        return {
            hasDeadline: true, tone, badge: `badge-${tone}`, label,
            elapsed, remaining, overdue, risk: !overdue && remaining <= 5,
            progress: Math.round((elapsed / total) * 100),
        };
    }

    function reviewDeadline(thesis) {
        const info = reviewDeadlineInfo(thesis);
        return info.hasDeadline ? info : null;
    }

    /** Badge de estado del expediente (EN_REVISION, APROBADO, ...). */
    function statusBadge(status) {
        const clean = (status || 'EN_REVISION').replace(/_/g, ' ');
        const map = {
            'EN REVISION': 'badge-primary',
            'EN REVISIÓN': 'badge-primary',
            'PENDIENTE': 'badge-warning',
            'PENDIENTE SECRETARIA': 'badge-warning',
            'EN CURSO': 'badge-primary',
            'EN PROCESO': 'badge-primary',
            'APROBADO': 'badge-success',
            'OBSERVADO': 'badge-warning',
            'OBSERVADO SECRETARIA': 'badge-warning',
            'RECHAZADO': 'badge-danger',
            'REVISADO': 'badge-success',
            'FINALIZADO': 'badge-success',
            'REGISTRADO': 'badge-neutral',
            'SUBSANADO': 'badge-success'
        };
        const normalized = clean.toUpperCase();
        const label = normalized === 'SUSTENTADO' ? 'FINALIZADO' : clean;
        return `<span class="badge ${map[normalized] || map[label.toUpperCase()] || 'badge-neutral'}">${escapeHTML(label)}</span>`;
    }

    /* ------------------------------------------------------------------ */
    /* Formato                                                            */
    /* ------------------------------------------------------------------ */

    /** Iniciales de un nombre completo (máximo 2 letras). */
    function initials(name) {
        const words = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return 'NA';
        const first = words[0][0] || '';
        const second = words.length > 1 ? words[1][0] : '';
        return (first + second).toUpperCase();
    }

    /** Fecha en formato peruano corto. */
    function formatDate(value) {
        if (!value) return 'No disponible';
        const d = new Date(value);
        if (isNaN(d.getTime())) return String(value);
        return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    /** Fecha + hora en formato peruano corto. */
    function formatDateTime(value) {
        if (!value) return 'No disponible';
        const d = new Date(value);
        if (isNaN(d.getTime())) return String(value);
        return d.toLocaleDateString('es-PE', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    }

    /** Identificador de expediente legible a partir del id numérico. */
    function expedientCode(id) {
        if (id === null || id === undefined || id === '') return '—';
        return `EXP-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
    }

    /** Código de expediente real del backend con respaldo local. */
    function expedienteCode(thesis) {
        const t = thesis || {};
        return t.expediente_code || expedientCode(t.id);
    }

    /* ------------------------------------------------------------------ */
    /* Etapas del procedimiento                                            */
    /* ------------------------------------------------------------------ */

    /**
     * Claves de las 3 etapas (coincide con STAGE_DEFS del backend).
     * El backend expone `stage` (1-6) y estas vistas trabajan con la etapa
     * agrupada: 1-2 → PROYECTO, 3-4 → BORRADOR, 5-6 → SUSTENTACION.
     */
    const STAGE_CODES = ['PROYECTO', 'BORRADOR', 'SUSTENTACION'];

    /**
     * Etapa vigente de un expediente a partir de su `stage` normativo (1-6).
     * Se refuerza con los hitos ya registrados para no retroceder la vista.
     * Sustituye a los campos `current_stage`/`stage_status` que el listado
     * de `/theses/` nunca envió.
     * @returns {'PROYECTO'|'BORRADOR'|'SUSTENTACION'}
     */
    function currentStage(thesis) {
        const t = thesis || {};
        // El backend envía `current_stage` (actualizado al aprobar cada etapa).
        // Se prefiere sobre `stage` (1-6, legacy) para no retroceder de etapa.
        if (t.current_stage && STAGE_CODES.indexOf(t.current_stage) !== -1) {
            return t.current_stage;
        }
        let stage = parseInt(t.stage, 10);
        if (!stage || stage < 1) stage = 1;

        const status = String(t.status || '').toUpperCase();
        if (status === 'SUSTENTADO') stage = Math.max(stage, 6);
        if (t.repository_status === 'DEPOSITADO') stage = Math.max(stage, 6);
        if (t.defense_result && String(t.defense_result).toUpperCase() !== 'PENDIENTE') {
            stage = Math.max(stage, 6);
        }
        if (t.defense_date) stage = Math.max(stage, 5);
        if (t.turnitin_status === 'APROBADO' || t.ethics_approved) stage = Math.max(stage, 4);
        if (status === 'APROBADO') stage = Math.max(stage, 4);

        stage = Math.min(Math.max(stage, 1), 6);
        return STAGE_CODES[Math.min(Math.ceil(stage / 2), STAGE_CODES.length) - 1];
    }

    /** Inserta el contenido de un estado "vacío" dentro de un contenedor. */
    function emptyState(container, icon, title, hint) {
        if (!container) return;
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i data-lucide="${icon || 'inbox'}" width="24" height="24"></i></div>
                <p class="empty-title">${escapeHTML(title)}</p>
                ${hint ? `<p class="empty-hint">${escapeHTML(hint)}</p>` : ''}
            </div>`;
        refreshIcons();
    }

    /** Enfoca el primer elemento interactivo dentro de un contenedor (accesibilidad). */
    function focusFirst(container) {
        if (!container) return;
        const focusable = container.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusable) focusable.focus();
    }

    /** Marca/saca el estado de carga de un botón. */
    function setLoading(button, isLoading, loadingText) {
        if (!button) return;

        // Las zonas de carga son <label> con un <input type="file"> dentro.
        // Reemplazar su innerHTML destruiría el input (y su listener), por eso
        // solo se atenúa el control y se cambia su texto visible.
        if (button.querySelector && button.querySelector('input[type="file"]')) {
            const textNode = button.querySelector('.dropzone-title, .doc-card-upload span');
            if (isLoading) {
                button.style.pointerEvents = 'none';
                button.style.opacity = '0.65';
                if (textNode) {
                    textNode.dataset.originalText = textNode.textContent;
                    textNode.textContent = loadingText || 'Procesando…';
                }
            } else {
                button.style.pointerEvents = '';
                button.style.opacity = '';
                if (textNode && textNode.dataset.originalText) {
                    textNode.textContent = textNode.dataset.originalText;
                    delete textNode.dataset.originalText;
                }
                refreshIcons();
            }
            return;
        }

        if (isLoading) {
            button.dataset.originalHtml = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `<span class="spinner"></span><span>${escapeHTML(loadingText || 'Procesando…')}</span>`;
        } else {
            button.disabled = false;
            if (button.dataset.originalHtml) {
                button.innerHTML = button.dataset.originalHtml;
                delete button.dataset.originalHtml;
            }
            refreshIcons();
        }
    }

    /* ------------------------------------------------------------------ */
    /* Sesión                                                             */
    /* ------------------------------------------------------------------ */

    /** Sesión activa (meta tag de PHP con identidad; sin token). */
    function session() {
        if (typeof getStoredSession === 'function') return getStoredSession();
        return null;
    }

    /* ------------------------------------------------------------------ */
    /* Pestañas accesibles                                                */
    /* ------------------------------------------------------------------ */

    function getTabPanels(tab, root) {
        const ctrl = tab.getAttribute('aria-controls') || tab.dataset.tabTarget || tab.dataset.tab;
        if (!ctrl) return [];
        return Array.from((root || document).querySelectorAll(`#${CSS.escape(ctrl)}, [data-tab-panel="${CSS.escape(ctrl)}"]`));
    }

    function activateTab(tab, { focus = false, emit = true } = {}) {
        if (!tab) return;
        const list = tab.closest('[role="tablist"], .tabs-nav, [data-tabs]');
        const root = list ? (list.closest('[data-tabs-root]') || document) : document;
        const tabs = list ? Array.from(list.querySelectorAll('[role="tab"], .tab-btn, [data-tab]')) : [tab];

        tabs.forEach(t => {
            const selected = t === tab;
            t.setAttribute('aria-selected', selected ? 'true' : 'false');
            t.setAttribute('tabindex', selected ? '0' : '-1');
            t.classList.toggle('is-active', selected);
            getTabPanels(t, root).forEach(p => {
                p.hidden = !selected;
                p.classList.toggle('hidden', !selected);
                p.setAttribute('aria-hidden', selected ? 'false' : 'true');
            });
        });

        if (focus) tab.focus();
        try { tab.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); } catch (_) {}
        if (emit) tab.dispatchEvent(new CustomEvent('ui:tabchange', { bubbles: true, detail: { tab, id: tab.dataset.tab || tab.getAttribute('aria-controls') } }));
    }

    function initTabs(scope = document) {
        const rootScope = scope || document;
        const explicit = Array.from(rootScope.querySelectorAll('[data-tabs="auto"], [data-ui-tabs="auto"]'));
        const roots = explicit.length ? explicit : Array.from(rootScope.querySelectorAll('[data-tabs="auto"]'));
        roots.forEach(list => {
            if (list.dataset.tabsReady === '1') return;
            list.dataset.tabsReady = '1';
            const tabs = Array.from(list.querySelectorAll('[role="tab"], .tab-btn, [data-tab]'));
            if (!tabs.length) return;

            tabs.forEach((tab, i) => {
                if (!tab.hasAttribute('role')) tab.setAttribute('role', 'tab');
                if (!tab.hasAttribute('tabindex')) tab.setAttribute('tabindex', i === 0 ? '0' : '-1');
                tab.addEventListener('click', () => activateTab(tab));
                tab.addEventListener('keydown', (e) => {
                    const idx = tabs.indexOf(tab);
                    let next = null;
                    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(idx + 1) % tabs.length];
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(idx - 1 + tabs.length) % tabs.length];
                    if (e.key === 'Home') next = tabs[0];
                    if (e.key === 'End') next = tabs[tabs.length - 1];
                    if (next) { e.preventDefault(); activateTab(next, { focus: true }); }
                });
            });

            const selected = tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0];
            activateTab(selected, { emit: false });
        });
    }

    // API pública
    window.UI = {
        escapeHTML, escapeAttr, refreshIcons, notify, toastHost,
        normalizeTrafficLight, deadlineState, reviewDeadline, reviewDeadlineInfo, statusBadge,
        initials, formatDate, formatDateTime, expedientCode, expedienteCode,
        currentStage, STAGE_CODES,
        emptyState, setLoading, session,
        initTabs, activateTab, focusFirst
    };

    // Inicialización: iconos y pestañas opt-in al cargar.
    document.addEventListener('DOMContentLoaded', () => {
        refreshIcons();
        initTabs(document);
    });
})(window);
