// Pruebas locales sin HTTP, PostgreSQL ni dependencias adicionales.
// Ejecutar: node --test tools/tests/agenda-acta.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../frontend/secretaria/agenda.js'), 'utf8');
const approved = { total: 3, aprobados: 3 };

function thesis(overrides = {}) {
    return {
        id: 1, status: 'APROBADO', stage_status: 'APROBADO',
        defense_act_signed: false, defense_date: '2026-12-15 11:00',
        juries: ['PRESIDENTE', 'SECRETARIO', 'VOCAL'].map((role, i) => ({
            jury_id: i + 1, teacher_id: i + 1, role, effective_role: role,
            is_active: true, evaluation_status: 'APROBADO',
        })),
        ...overrides,
    };
}

function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}

function harness({ detail = thesis(), summary = approved, get, post } = {}) {
    const nodes = new Map();
    const messages = [], requests = [], posts = [];
    function element() {
        const classes = new Set(['hidden']);
        return {
            value: '', disabled: true, textContent: '', innerHTML: '',
            classList: {
                add: c => classes.add(c),
                remove: c => classes.delete(c),
                contains: c => classes.has(c),
                toggle: (c, on) => on ? classes.add(c) : classes.delete(c),
            },
            setAttribute(name, value) { this[name] = value; },
            querySelector() { return { textContent: '' }; },
        };
    }
    for (const id of [
        'agendaActaBody', 'agendaActaFooter', 'agendaActaModal',
        'agendaActaResult', 'agendaActaScore', 'agendaActaScoreField',
        'agendaActaSubmit', 'agendaActaStatus',
    ]) nodes.set(id, element());
    const context = vm.createContext({
        window: {},
        document: { getElementById: id => nodes.get(id) || null },
        UI: {
            escapeHTML: String, expedientCode: String, refreshIcons() {},
            notify: (message, tone) => messages.push({ message, tone }),
        },
        api: {
            async get(url) {
                requests.push(url);
                return get ? get(url) : url.includes('/evaluations/') ? summary : detail;
            },
            async post(url, body) {
                posts.push({ url, body });
                return post ? post(url, body) : { message: 'Acta registrada' };
            },
        },
    });
    vm.runInContext(source, context);
    vm.runInContext('Agenda.all = [{id: 1, status: "APROBADO"}, {id: 2, status: "APROBADO"}]', context);
    return {
        context, nodes, requests, posts, messages,
        state: () => vm.runInContext('Agenda', context),
    };
}

for (const n of [0, 1, 2, 4]) {
    test(`${n} aprobaciones no habilitan el acta`, async () => {
        const h = harness({ summary: { total: n, aprobados: n } });
        await h.context.verSustentacion(1);
        assert.equal(h.state().actaCanSubmit, false);
        assert.equal(h.nodes.get('agendaActaSubmit').disabled, true);
        assert.equal(h.nodes.get('agendaActaModal').classList.contains('hidden'), false);
    });
}

test('tres aprobaciones de Sustentación habilitan el acta y consultan la fase exacta', async () => {
    const h = harness();
    await h.context.verSustentacion(1);
    assert.equal(h.state().actaCanSubmit, true);
    assert.equal(h.nodes.get('agendaActaResult').disabled, false);
    assert.equal(h.nodes.get('agendaActaScore').disabled, true); // Sin resultado elegido.
    assert.equal(h.nodes.get('agendaActaSubmit').disabled, false);
    assert.deepEqual(h.requests, [
        '/theses/1?stage=SUSTENTACION',
        '/evaluations/summary/1?stage=SUSTENTACION',
    ]);
});

test('aprobación global no reemplaza dictámenes de Sustentación', async () => {
    const detail = thesis();
    detail.juries[2].evaluation_status = 'PENDIENTE';
    const h = harness({ detail });
    await h.context.verSustentacion(1);
    assert.equal(h.state().actaCanSubmit, false);
});

for (const kind of ['observado', 'rechazado', 'cargo repetido', 'docente repetido', 'reserva', 'sin terna', 'sin docente']) {
    test(`bloquea el acta con ${kind}`, async () => {
        const detail = thesis();
        if (kind === 'observado') detail.juries[2].evaluation_status = 'OBSERVADO';
        if (kind === 'rechazado') detail.juries[2].evaluation_status = 'RECHAZADO';
        if (kind === 'cargo repetido') detail.juries[2].effective_role = 'PRESIDENTE';
        if (kind === 'docente repetido') detail.juries[2].teacher_id = 1;
        if (kind === 'reserva') detail.juries[2].is_active = false;
        if (kind === 'sin terna') detail.juries = [];
        if (kind === 'sin docente') delete detail.juries[2].teacher_id;
        const h = harness({ detail });
        await h.context.verSustentacion(1);
        assert.equal(h.state().actaCanSubmit, false);
    });
}

test('permite accesitario activado por el backend y excluye la reserva restante', async () => {
    const detail = thesis();
    detail.juries[0].role = 'ACCESITARIO';
    detail.juries.push({ role: 'ACCESITARIO', is_active: false });
    const h = harness({ detail });
    await h.context.verSustentacion(1);
    assert.equal(h.state().actaCanSubmit, true);
});

for (const overrides of [
    { status: 'SUSTENTADO' }, { defense_act_signed: true }, { status: 'EN_REVISION' },
]) {
    test(`consulta de solo lectura: ${JSON.stringify(overrides)}`, async () => {
        const h = harness({ detail: thesis(overrides) });
        await h.context.verSustentacion(1);
        assert.equal(h.nodes.get('agendaActaSubmit').disabled, true);
        assert.equal(h.nodes.get('agendaActaResult').disabled, true);
        assert.equal(h.nodes.get('agendaActaScore').disabled, true);
    });
}

for (const value of [null, {}, { error: 'No autorizado' }, { total: '3', aprobados: '3' }]) {
    test(`falla cerrado con resumen inválido: ${JSON.stringify(value)}`, async () => {
        const h = harness({ summary: value });
        await h.context.verSustentacion(1);
        assert.equal(h.state().actaCanSubmit, false);
        assert.match(h.nodes.get('agendaActaStatus').textContent, /No se pudieron verificar/);
        assert.equal(h.nodes.get('agendaActaSubmit').disabled, true);
    });
}

test('error de red deja el modal abierto pero bloqueado', async () => {
    const h = harness({ get: () => { throw new Error('Red no disponible'); } });
    await h.context.verSustentacion(1);
    assert.equal(h.nodes.get('agendaActaModal').classList.contains('hidden'), false);
    assert.equal(h.nodes.get('agendaActaSubmit').disabled, true);
    assert.equal(h.nodes.get('agendaActaModal')['aria-busy'], 'false');
});

test('cargar no permite guardar y cerrar invalida respuestas pendientes', async () => {
    const pending = deferred();
    const h = harness({ get: () => pending.promise });
    const opening = h.context.verSustentacion(1);
    assert.equal(h.state().actaCanSubmit, false);
    await h.context.registrarActa(1);
    assert.equal(h.posts.length, 0);
    h.context.closeAgendaActa();
    pending.resolve(thesis());
    await opening;
    assert.equal(h.state().actaCanSubmit, false);
    assert.equal(h.nodes.get('agendaActaModal').classList.contains('hidden'), true);
});

test('una respuesta antigua no sobrescribe otro expediente abierto', async () => {
    const pending = deferred();
    const h = harness({
        get: url => /\/1\?/.test(url)
            ? pending.promise
            : url.includes('/evaluations/') ? approved : thesis({ id: 2 }),
    });
    const first = h.context.verSustentacion(1);
    await h.context.verSustentacion(2);
    pending.resolve(thesis({ id: 1 }));
    await first;
    assert.equal(h.state().actaThesisId, '2');
    assert.equal(h.state().actaCanSubmit, true);
});

test('no registra otro expediente ni un modal no verificado', async () => {
    const h = harness();
    await h.context.registrarActa(1);
    await h.context.verSustentacion(1);
    await h.context.registrarActa(2);
    assert.equal(h.posts.length, 0);
});

test('valida resultado y nota antes de enviar', async () => {
    const h = harness();
    await h.context.verSustentacion(1);
    await h.context.registrarActa(1);
    h.nodes.get('agendaActaResult').value = 'UNANIMIDAD';
    await h.context.registrarActa(1);
    assert.equal(h.posts.length, 0);
});

test('backend rechaza el acta: conserva modal y permite corregir', async () => {
    const h = harness({ post: () => ({ error: 'La nota debe ser al menos 14' }) });
    await h.context.verSustentacion(1);
    h.nodes.get('agendaActaResult').value = 'UNANIMIDAD';
    h.nodes.get('agendaActaScore').value = '13';
    await h.context.registrarActa(1);
    assert.equal(h.nodes.get('agendaActaModal').classList.contains('hidden'), false);
    assert.equal(h.nodes.get('agendaActaSubmit').disabled, false);
    assert.match(h.messages.at(-1).message, /al menos 14/);
});

test('guarda una sola vez ante doble clic y cierra solo después de éxito', async () => {
    const pending = deferred();
    const h = harness({ post: () => pending.promise });
    await h.context.verSustentacion(1);
    h.nodes.get('agendaActaResult').value = 'UNANIMIDAD';
    h.nodes.get('agendaActaScore').value = '18';
    const saving = h.context.registrarActa(1);
    await h.context.registrarActa(1);
    assert.equal(h.posts.length, 1);
    assert.equal(h.nodes.get('agendaActaSubmit').disabled, true);
    pending.resolve({ message: 'Acta registrada' });
    await saving;
    assert.equal(h.posts[0].url, '/theses/1/defense-act');
    assert.equal(h.posts[0].body.score, 18);
    assert.equal(h.nodes.get('agendaActaModal').classList.contains('hidden'), true);
    assert.equal(h.state().actaCanSubmit, false);
});
