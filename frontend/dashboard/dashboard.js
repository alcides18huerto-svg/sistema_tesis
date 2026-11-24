/**
 * Dashboard General interactivo — Conexión con Backend Flask API
 */
document.addEventListener('DOMContentLoaded', async () => {
    if (typeof checkSession === 'function') checkSession();

    // Cargar resumen general desde /api/reports/overview
    await loadOverview();

    // Cargar las últimas tesis desde /api/theses/
    await loadRecentTheses();
});

async function loadOverview() {
    try {
        const data = await (window.services?.reports?.overview() || api.get('/reports/overview'));
        if (data.error || data.isOffline) throw new Error(data.error || 'No se pudo conectar con la API de métricas.');

        const byStatus = data.by_status || {};
        setKPI('val-total',    data.total_theses ?? 0,  `${data.total_students ?? 0} estudiantes · ${data.total_teachers ?? 0} docentes`);
        setKPI('val-revision', byStatus['EN_REVISION'] ?? 0, 'Por evaluar');
        setKPI('val-aprobadas', byStatus['APROBADO'] ?? 0,   'Histórico');
        setKPI('val-vencidas', data.overdue_evaluations ?? 0, 'Requieren atención');

    } catch (e) {
        console.warn('[Dashboard] Error al cargar overview:', e);
        const container = document.getElementById('kpi-cards');
        if (container) container.innerHTML = '<p style="color:var(--color-danger);text-align:center;padding:var(--space-6);">No se pudo conectar con la API de métricas. Verifique que el backend Flask esté en ejecución.</p>';
    }
}

async function loadRecentTheses() {
    const container = document.getElementById('recent-theses-list');
    if (!container) return;

    try {
        const data = await (window.services?.reports?.theses() || api.get('/theses/'));
        if (data.error) throw new Error(data.error);
        if (!Array.isArray(data)) throw new Error('Formato de respuesta inválido de la API.');

        if (data.length === 0) {
            container.innerHTML = '<p style="color:var(--color-text-muted);text-align:center;padding:var(--space-6);">No hay tesis registradas aún.</p>';
            return;
        }

        // Mostrar las 5 más recientes
        const recent = data.slice(0, 5);
        container.innerHTML = recent.map(t => getThesisRowHTML(t)).join('');

    } catch (e) {
        container.innerHTML = `<p style="color:var(--color-danger);text-align:center;padding:var(--space-6);">Error cargando tesis: ${escapeHTML(String(e.message))}</p>`;
    }
}

function setKPI(elementId, value, sub) {
    const el = document.getElementById(elementId);
    if (el) {
        el.innerHTML = `<span style="transition:all 0.5s ease;">${value}</span>`;
    }
    const subId = elementId + '-sub';
    const subEl = document.getElementById(subId);
    if (subEl && sub) subEl.textContent = sub;
}

function statusBadge(status) {
    const map = {
        'EN_REVISION': { color: 'var(--color-warning)', label: 'En Revisión' },
        'APROBADO':    { color: 'var(--color-success)', label: 'Aprobado' },
        'OBSERVADO':   { color: 'var(--color-danger)',  label: 'Observado' },
        'REGISTRADO':  { color: 'var(--color-primary)', label: 'Registrado' },
        'RECHAZADO':   { color: '#ef4444',              label: 'Rechazado' },
    };
    const s = map[status] || { color: 'var(--color-text-muted)', label: String(status || 'Desconocido') };
    return `<span style="background:var(--color-surface-hover);padding:2px 10px;border-radius:12px;color:${s.color};font-size:0.78rem;">${escapeHTML(s.label)}</span>`;
}

function trafficLight(tl) {
    if (!tl) return '';
    const color = (typeof tl === 'object') ? tl.color : tl;
    const icons = { 'VERDE': '🟢', 'AMARILLO': '🟡', 'ROJO': '🔴' };
    return `<span title="Semáforo de plazo">${icons[color] || ''}</span>`;
}

function getThesisRowHTML(t) {
    return `
        <div style="display:flex;align-items:center;gap:var(--space-4);padding:var(--space-3) 0;border-bottom:1px solid var(--color-border);">
            <div style="flex:1;">
                <p style="font-weight:600;margin-bottom:2px;">${escapeHTML(t.title)}</p>
                <p style="color:var(--color-text-muted);font-size:0.82rem;">${escapeHTML(t.author)} · ${t.submission_date ? t.submission_date.split(' ')[0] : ''}</p>
            </div>
            <div style="display:flex;gap:var(--space-2);align-items:center;">
                ${statusBadge(t.status)}
                ${trafficLight(t.traffic_light)}
            </div>
        </div>`;
}

function escapeHTML(str) {
    const d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
}
