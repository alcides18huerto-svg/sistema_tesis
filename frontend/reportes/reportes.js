
/**
 * Módulo de Reportes Institucionales UNHEVAL — versión real
 * Genera PDFs con jsPDF usando datos de la API Flask (PostgreSQL).
 */
document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    const reportCards = document.querySelectorAll('.card');
    reportCards.forEach((card, index) => {
        const btn = card.querySelector('button');
        if (!btn) return;

        btn.addEventListener('click', async () => {
            btn.disabled = true;
            btn.textContent = 'Obteniendo datos de la API...';

            try {
                let data = null;
                let reportType = "Reporte";
                let columns = [];

                if (index === 0) {
                    reportType = "Expedientes de Tesis";
                    data = await api.get('/theses/');
                    columns = ['ID', 'Título', 'Tesista', 'Estado', 'Fecha'];
                } else if (index === 1) {
                    reportType = "Estadísticas de Evaluaciones";
                    data = await api.get('/reports/evaluations');
                } else if (index === 2) {
                    reportType = "Control de Plazos Normativos";
                    data = await api.get('/reports/traffic-light');
                    columns = ['ID', 'Título', 'Tesista', 'Estado', 'Semáforo'];
                } else if (index === 3) {
                    reportType = "Auditoría de Sistema";
                    data = await api.get('/reports/audit-logs');
                    columns = ['Fecha', 'Usuario', 'Acción', 'Entidad', 'IP'];
                }

                if (!data || data.error || data.isOffline) {
                    throw new Error(data?.error || 'No se pudo conectar con la API de reportes.');
                }

                generatePdf(reportType, data, columns);

            } catch (err) {
                console.error('Error al generar reporte:', err);
                alert('⚠️ No se pudo generar el reporte: ' + (err.message || 'servidor no disponible'));
            } finally {
                btn.disabled = false;
                btn.textContent = 'Generar PDF';
            }
        });
    });
});

/**
 * Genera un PDF con los datos reales obtenidos de la API.
 */
function generatePdf(reportType, data, columns) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const dateStr = new Date().toLocaleString('es-PE');
    const user = (typeof getStoredSession === 'function') ? (getStoredSession() || {}) : {};

    doc.setFontSize(16);
    doc.text('UNHEVAL - Sistema de Tesis', 14, 15);
    doc.setFontSize(11);
    doc.text(`Reporte: ${reportType}`, 14, 23);
    doc.setFontSize(8);
    doc.text(`Generado: ${dateStr} · Usuario: ${user.name || user.email || 'N/A'}`, 14, 29);
    doc.line(14, 33, 196, 33);

    const startY = 40;

    if (Array.isArray(data) && columns && columns.length) {
        const rows = data.map(item => {
            if (reportType === 'Auditoría de Sistema') {
                return [item.timestamp, item.user, item.action, `${item.entity_type || ''} #${item.entity_id ?? ''}`, item.ip_address || 'Local'];
            }
            if (reportType === 'Control de Plazos Normativos') {
                const tl = item.traffic_light && typeof item.traffic_light === 'object'
                    ? (item.traffic_light.badge || item.traffic_light.color)
                    : (item.traffic_light || '—');
                return [String(item.id), String(item.title || '').substring(0, 50), item.author || 'N/A', item.status || '', String(tl)];
            }
            // Expedientes de tesis (listado general)
            return [
                String(item.id),
                String(item.title || '').substring(0, 50),
                item.author || 'N/A',
                item.status || '',
                item.submission_date || ''
            ];
        });
        doc.setFontSize(8);
        if (doc.autoTable) {
            doc.autoTable({ head: [columns], body: rows, startY: startY, styles: { fontSize: 7 } });
        } else {
            rows.forEach((r, i) => doc.text(r.join(' | '), 14, startY + i * 5));
        }
    } else if (data && typeof data === 'object') {
        doc.setFontSize(10);
        let y = startY;
        Object.entries(data).forEach(([k, v]) => {
            if (typeof v === 'object' && v !== null) {
                doc.setFont(undefined, 'bold');
                doc.text(`${k}:`, 14, y); y += 6;
                doc.setFont(undefined, 'normal');
                Object.entries(v).forEach(([k2, v2]) => {
                    doc.text(`   ${k2}: ${v2}`, 20, y); y += 5;
                });
            } else {
                doc.text(`${k}: ${v}`, 14, y); y += 5;
            }
        });
    } else {
        doc.text('Sin datos disponibles.', 14, startY);
    }

    doc.save(`Reporte_${reportType.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
}
