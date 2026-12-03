// Prueba local del HTML/JS real. API simulada y persistida en sessionStorage;
// no contacta Flask, PostgreSQL ni proveedores externos.
import { readFileSync } from 'node:fs';

export default async function (page, ui) {
    const php = readFileSync(new URL('../../frontend/jurado/evaluacion.php', import.meta.url), 'utf8');
    const markup = php.slice(php.indexOf('<style>'), php.indexOf("<?php include '../includes/footer.php'"))
        .replace(/<\?php[\s\S]*?\?>/g, '');
    const source = readFileSync(new URL('../../frontend/jurado/jurado.js', import.meta.url), 'utf8');
    const uiSource = readFileSync(new URL('../../frontend/js/ui.js', import.meta.url), 'utf8');
    const mock = `
        const initial = {
            evaluation: {id:10, jury_id:3, eval_stage:'PROYECTO', status:'PENDIENTE', completed_date:null},
            notes: [{id:90, description:'Observación histórica de un ciclo anterior', page_number:9, can_delete:false}],
            nextId:100
        };
        const qa = JSON.parse(sessionStorage.getItem('qa-observations') || 'null') || initial;
        function persistQA() { sessionStorage.setItem('qa-observations', JSON.stringify(qa)); }
        window.api = {
            async get(url) {
                if (url.startsWith('/evaluations/my/')) return {...qa.evaluation};
                if (url.startsWith('/observations/evaluation/')) return qa.notes.map(n => ({
                    ...n, can_delete: n.can_delete && !qa.evaluation.completed_date
                }));
                if (url.startsWith('/documents/thesis/')) return [];
                if (url.startsWith('/theses/')) return {
                    id:1, title:'Tesis de prueba local', author:'Tesista de prueba local',
                    current_stage:'PROYECTO', status:'EN_REVISION'
                };
                throw new Error('GET inesperado: ' + url);
            },
            async post(url, body) {
                if (qa.evaluation.completed_date) return {error:'Evaluación finalizada'};
                if (url === '/evaluations/10/observations') {
                    const note = {id:qa.nextId++, description:body.description, page_number:body.page_number, can_delete:true};
                    qa.notes.push(note);
                    qa.evaluation.status = 'EN_CURSO';
                    persistQA();
                    return {observation_id:note.id, evaluation_status:'EN_CURSO', can_delete:true};
                }
                if (url === '/evaluations/10/complete') {
                    qa.evaluation.status = body.result;
                    qa.evaluation.completed_date = '2026-12-02 23:00';
                    persistQA();
                    return {message:'Dictamen registrado'};
                }
                throw new Error('POST inesperado: ' + url);
            },
            async delete(url) {
                if (document.body.dataset.failDelete === 'true') return {error:'El servidor rechazó la eliminación de prueba'};
                const id = Number(url.split('/').pop());
                const note = qa.notes.find(n => n.id === id);
                if (!note?.can_delete || qa.evaluation.completed_date) return {error:'Observación protegida'};
                qa.notes = qa.notes.filter(n => n.id !== id);
                persistQA();
                return {message:'Observación eliminada'};
            }
        };
    `;
    const css = readFileSync(new URL('../../frontend/assets/css/app.css', import.meta.url), 'utf8');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head>
        <body>${markup}<div id="toastHost"></div><script>${uiSource}\n${mock}\n${source}</script></body></html>`;
    const url = 'http://127.0.0.1:55449/qa-jurado?id=1&stage=PROYECTO';
    await page.route('http://127.0.0.1:55449/**', route => route.fulfill({
        status: 200, contentType: 'text/html; charset=utf-8', body: html,
    }));
    await page.goto(url);
    await page.locator('#obsList li').waitFor();
    async function clickNamed(label) {
        const snapshot = await ui.snapshot();
        const match = snapshot.match(new RegExp('@(e\\d+) button "' + label + '"'));
        if (!match) throw new Error('Botón ausente: ' + label + '\\n' + snapshot);
        await ui.click(match[1]);
    }
    for (const text of ['Precisar los objetivos del proyecto', 'Precisar el tamaño de muestra']) {
        await page.locator('#obsInput').fill(text);
        await page.getByLabel('Página observada').fill('12');
        await clickNamed('Guardar observación');
        await page.waitForFunction(() => document.getElementById('obsInput').value === '');
    }
    if (await page.locator('#obsList li').count() !== 3) throw new Error('No guardó las dos observaciones');
    if (!await page.getByRole('button', {name:'Enviar dictamen final'}).isEnabled()) {
        throw new Error('Las notas bloquean el dictamen');
    }
    await page.evaluate(() => { document.body.dataset.failDelete = 'true'; });
    await clickNamed('Eliminar observación preliminar');
    await page.getByText('No se pudo eliminar la observación:', {exact:false}).waitFor();
    if (await page.locator('#obsList li').count() !== 3) throw new Error('Eliminó visualmente tras rechazo de API');
    await page.evaluate(() => { document.body.dataset.failDelete = 'false'; });
    await clickNamed('Eliminar observación preliminar');
    await page.waitForFunction(() => document.querySelectorAll('#obsList li').length === 2);
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('#obsList li').length === 2);
    await page.getByText('Observación histórica de un ciclo anterior', {exact:true}).waitFor();
    if (await page.getByRole('button', {name:'Eliminar observación preliminar'}).count() !== 1) {
        throw new Error('Una nota histórica permite eliminación');
    }
    await page.locator('#obsList').scrollIntoViewIfNeeded();
    await page.screenshot({
        path:'C:/Users/Computador/AppData/Local/Temp/opencode/qa-jurado-observaciones.png', fullPage:true,
    });
    const before = await ui.snapshot({full:true});
    page.on('dialog', dialog => dialog.accept());
    await clickNamed('Enviar dictamen final');
    await page.waitForFunction(() => document.getElementById('btnSubmitEval').disabled);
    await page.reload();
    await page.waitForFunction(() => document.getElementById('btnSubmitEval').disabled);
    await page.waitForFunction(() => document.querySelectorAll('#obsList li').length === 2);
    if (!await page.locator('#obsInput').isDisabled()) throw new Error('Observaciones siguen editables');
    if (await page.getByRole('button', {name:'Eliminar observación preliminar'}).count() !== 0) {
        throw new Error('Dictamen final permite eliminar notas');
    }
    return {
        multipleNotes: true, dictamenNotBlocked: true, deleteFailurePreservesNote: true,
        deletionPersistsAfterReload: true, historyProtected: true, finalReadOnly: true,
        realDatabaseUsed: false, before,
    };
}
