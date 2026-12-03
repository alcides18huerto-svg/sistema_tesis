// HTML/JS reales de Secretaría; respuestas simuladas, sin acceder a la BD activa.
import { readFileSync } from 'node:fs';

export default async function (page, ui) {
    const php = readFileSync(new URL('../../frontend/secretaria/expedientes.php', import.meta.url), 'utf8');
    const markup = php.slice(php.indexOf('<div'), php.indexOf("<?php include '../includes/footer.php'"))
        .replace(/<\?php[\s\S]*?\?>/g, '');
    const uiSource = readFileSync(new URL('../../frontend/js/ui.js', import.meta.url), 'utf8');
    const secretaria = readFileSync(new URL('../../frontend/secretaria/secretaria.js', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../../frontend/assets/css/app.css', import.meta.url), 'utf8');
    const mock = `
        const cases = [
            {id:1, author:'Sin revisión iniciada', status:'REGISTRADO', traffic_light:null},
            {id:2, author:'Vencimiento durante el día', status:'EN_REVISION', traffic_light:{
                remaining_days:0, is_due_today:true, is_overdue:false, state:'POR_VENCER',
                due_date:'2026-12-02', from_date:'2026-12-02', due_datetime:'2026-12-02 23:59'
            }},
            {id:3, author:'Vencimiento ya superado', status:'EN_REVISION', traffic_light:{
                remaining_days:0, overdue_days:2, is_overdue:true, state:'VENCIDO',
                due_date:'2026-11-30', from_date:'2026-12-02'
            }},
            {id:4, author:'Revisión dentro del plazo', status:'EN_REVISION', traffic_light:{
                remaining_days:7, is_overdue:false, is_due_today:false, state:'EN_PLAZO',
                due_date:'2026-12-11', from_date:'2026-12-02'
            }},
            {id:5, author:'Sin más días hábiles antes del domingo', status:'EN_REVISION', traffic_light:{
                remaining_days:0, is_overdue:false, is_due_today:false, state:'POR_VENCER',
                due_date:'2026-12-06', from_date:'2026-12-04'
            }}
        ].map(t => ({...t, expediente_code:'QA-' + t.id, current_stage:'PROYECTO', formal_review_status:'APROBADO'}));
        window.api = { async get(url) {
            if (url === '/theses/') return cases;
            throw new Error('Consulta inesperada: ' + url);
        }};
        document.addEventListener('DOMContentLoaded', () => renderSlaBanner(cases[0]));
    `;
    await page.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head>
        <body>${markup}<section id="verExpSlaBanner" style="margin:20px;padding:20px"></section>
        <script>${uiSource}\n${mock}\n${secretaria}</script></body></html>`);
    await page.waitForFunction(() => document.querySelectorAll('#expedientesList tr').length === 5);
    const rows = await page.locator('#expedientesList tr').allTextContents();
    function rowFor(name) {
        const row = rows.find(r => r.includes(name));
        if (!row) throw new Error('No aparece el caso: ' + name);
        return row;
    }
    if (!rowFor('Sin revisión iniciada').includes('Sin plazo asignado')) throw new Error('Se inventó plazo para null');
    if (!rowFor('Vencimiento durante el día').includes('Vence hoy')) throw new Error('No distingue vence hoy');
    if (!rowFor('Vencimiento ya superado').includes('2 días hábiles de retraso')) throw new Error('No distingue vencido');
    if (!rowFor('Revisión dentro del plazo').includes('quedan 7')) throw new Error('No muestra días pendientes');
    if (rowFor('Sin más días hábiles').includes('Vence hoy')) throw new Error('Cero días no significa vence hoy');
    const banner = page.locator('#verExpSlaBanner');
    if (!(await banner.innerText()).includes('Sin plazo asignado')) throw new Error('Detalle sigue convirtiendo null a cero');
    if (await banner.locator('.progress').count()) throw new Error('Detalle muestra progreso sin plazo');
    const snapshot = await ui.snapshot({ full:true });
    await page.screenshot({
        path:'C:/Users/Computador/AppData/Local/Temp/opencode/qa-plazos-secretaria.png', fullPage:true,
    });
    return { correctNull: true, dueTodayDistinct: true, overdueDistinct: true, detailConsistent: true, realDatabaseUsed: false, snapshot };
}
