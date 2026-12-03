// Ejecutar con browser-automation/browser.mjs about:blank --script <este archivo>.
// Usa el HTML y JS reales con respuestas simuladas: no contacta la API ni escribe en BD.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export default async function (page, ui) {
    const agenda = readFileSync(new URL('../../frontend/secretaria/agenda.js', import.meta.url), 'utf8');
    const php = readFileSync(new URL('../../frontend/secretaria/agenda.php', import.meta.url), 'utf8');
    const uiSource = readFileSync(new URL('../../frontend/js/ui.js', import.meta.url), 'utf8');
    const modal = php.slice(php.indexOf('<div id="agendaActaModal"'), php.indexOf("<?php include '../includes/footer.php'"));
    const bootstrap = `
        const sample = {
            id: 1, status: 'APROBADO', expediente_code: 'QA-LOCAL-001',
            author: 'Tesista de prueba local', defense_date: '2026-12-15 11:00',
            defense_modality: 'PRESENCIAL', defense_location: 'Sala de prueba',
            defense_act_signed: false
        };
        window.api = {
            async get(url) {
                if (url === '/theses/') return [sample];
                if (document.body.dataset.scenario === 'error') return {error: 'API no disponible'};
                const count = Number(document.body.dataset.count);
                if (url.includes('/evaluations/summary/')) return {total: count, aprobados: count};
                return {
                    ...sample,
                    juries: ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].map((role, i) => ({
                        teacher_id: i + 1, role, effective_role: role, is_active: true,
                        evaluation_status: i < count ? 'APROBADO' : 'PENDIENTE'
                    }))
                };
            },
            async post(url, payload) {
                if (url !== '/theses/1/defense-act' || payload.score !== 18) throw new Error('Petición incorrecta');
                sample.status = 'SUSTENTADO';
                sample.defense_act_signed = true;
                document.body.dataset.saved = 'true';
                return {message: 'Acta de prueba registrada'};
            }
        };
        Agenda.all = [sample];
        document.getElementById('qaOpenActa').addEventListener('click', () => verSustentacion(1));
        initAgenda();
    `;
    await page.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"></head>
        <body data-count="0"><main style="padding:24px"><h1>Agenda de Sustentaciones · Prueba local</h1>
        <button id="qaOpenActa" class="btn btn-primary">Abrir acta de prueba</button></main>
        ${modal}<script>${uiSource}\n${agenda}\n${bootstrap}</script></body></html>`);
    await page.addStyleTag({ path: fileURLToPath(new URL('../../frontend/assets/css/app.css', import.meta.url)) });

    async function clickNamed(label) {
        const snapshot = await ui.snapshot();
        const match = snapshot.match(new RegExp('@(e\\d+) button "' + label + '"'));
        if (!match) throw new Error('No aparece el botón: ' + label + '\n' + snapshot);
        await ui.click(match[1]);
    }
    const checks = [];
    for (const count of [0, 1, 2, 3]) {
        await page.evaluate(n => { document.body.dataset.count = String(n); }, count);
        await clickNamed('Abrir acta de prueba');
        await page.locator('#agendaActaModal[aria-busy="false"]').waitFor();
        const disabled = await page.locator('#agendaActaSubmit').isDisabled();
        if (disabled !== (count !== 3)) throw new Error('Habilitación incorrecta con ' + count + ' aprobaciones');
        checks.push({ approvals: count, disabled });
        await clickNamed('Cerrar');
    }
    await page.evaluate(() => { document.body.dataset.scenario = 'error'; });
    await clickNamed('Abrir acta de prueba');
    await page.locator('#agendaActaModal[aria-busy="false"]').waitFor();
    if (!await page.locator('#agendaActaSubmit').isDisabled()) throw new Error('Error de API permite registrar');
    await page.getByText('No se pudieron verificar los dictámenes.', { exact: false }).waitFor();
    checks.push({ apiError: true, disabled: true });
    await clickNamed('Cerrar');
    await page.evaluate(() => { delete document.body.dataset.scenario; });

    await clickNamed('Abrir acta de prueba');
    await page.locator('#agendaActaModal[aria-busy="false"]').waitFor();
    const snapshot = await ui.snapshot({ full: true });
    await page.getByLabel('Resultado *').selectOption('UNANIMIDAD');
    await page.getByLabel('Nota (0–20) *').fill('18');
    await page.screenshot({
        path: 'C:/Users/Computador/AppData/Local/Temp/opencode/qa-acta-modal.png',
        fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (overflow) throw new Error('Desbordamiento horizontal en móvil');
    await clickNamed('Registrar acta de sustentación');
    await page.waitForFunction(() => document.body.dataset.saved === 'true');
    if (await page.locator('#agendaActaModal').isVisible()) throw new Error('No cierra después de éxito');
    await clickNamed('Abrir acta de prueba');
    await page.locator('#agendaActaModal[aria-busy="false"]').waitFor();
    if (!await page.locator('#agendaActaSubmit').isDisabled()) throw new Error('Acta registrada sigue editable');
    await page.getByText('Acta registrada. Consulta de solo lectura.').waitFor();
    return { checks, savedInMockOnly: true, readOnlyAfterSave: true, mobileOverflow: overflow, snapshot };
}
