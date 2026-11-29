/**
 * Módulo de Reportes Institucionales UNHEVAL.
 * Los PDF se generan en el backend (/api/reports/pdf/<tipo>) con datos reales
 * de PostgreSQL. Antes se invocaba un jsPDF que nunca se cargaba.
 */
document.addEventListener('DOMContentLoaded', () => {
    if (typeof checkSession === 'function') checkSession();

    // Orden de las tarjetas (compatible con el HTML actual).
    const tipos = ['expedientes', 'estadisticas', 'plazos', 'auditoria'];

    document.querySelectorAll('.card button[data-report]').forEach((btn, index) => {
        btn.addEventListener('click', async () => {
            const tipo = btn.dataset.report || tipos[index];
            if (!tipo) return;

            const label = btn.querySelector('[data-report-label]');
            const original = label ? label.textContent : btn.textContent;
            btn.disabled = true;
            if (label) label.textContent = 'Generando…';
            else btn.textContent = 'Generando PDF…';

            try {
                const blob = await window.api.getBlob(`/reports/pdf/${encodeURIComponent(tipo)}`);
                if (!(blob instanceof Blob)) {
                    throw new Error('Respuesta inesperada del servidor.');
                }
                const fecha = new Date().toISOString().slice(0, 10);
                downloadBlob(blob, `reporte_${tipo}_${fecha}.pdf`);
                if (window.UI && typeof window.UI.notify === 'function') {
                    window.UI.notify('Reporte PDF generado correctamente.', 'success');
                }
            } catch (err) {
                console.error('Error al generar reporte:', err);
                const msg = (err && (err.message || err.error)) || 'servidor no disponible';
                if (window.UI && typeof window.UI.notify === 'function') {
                    window.UI.notify(`No se pudo generar el reporte: ${msg}`, 'error');
                } else {
                    alert(`No se pudo generar el reporte: ${msg}`);
                }
            } finally {
                btn.disabled = false;
                if (label) label.textContent = original || 'Generar PDF';
                else btn.textContent = original || 'Generar PDF';
            }
        });
    });
});

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}
