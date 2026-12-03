// node --test tools/tests/plazos-semaforo.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness() {
    const banner = { hidden: true, innerHTML: '', className: '' };
    const context = vm.createContext({
        window: {}, document: {
            readyState: 'loading', addEventListener() {},
            getElementById(id) { return id === 'verExpSlaBanner' ? banner : null; },
        },
    });
    const load = file => vm.runInContext(
        fs.readFileSync(path.join(__dirname, '../../frontend', file), 'utf8'), context,
    );
    load('js/ui.js');
    context.UI = context.window.UI;
    load('secretaria/secretaria.js');
    load('administrador/administrador.js');
    return { context, banner, info: t => context.UI.reviewDeadlineInfo(t) };
}

function thesis(light, status = 'EN_REVISION') {
    return { status, traffic_light: light };
}

function light(remaining_days, extra = {}) {
    return {
        state: 'POR_VENCER', remaining_days, overdue_days: 0,
        is_overdue: false, business_days_deadline: 15,
        due_date: '2026-12-02', from_date: '2026-12-02', ...extra,
    };
}

for (const value of [null, undefined, {}, { remaining_days: null }, { remaining_days: '' }, { remaining_days: false }, { remaining_days: '0' }]) {
    test(`ausencia o dato inválido no se convierte en 15/15: ${JSON.stringify(value)}`, () => {
        const h = harness();
        const row = thesis(value);
        for (const info of [h.info(row), h.context.businessDaysInfo(row), h.context.supervisionDeadline(row)]) {
            assert.equal(info.label, 'Sin plazo asignado');
            assert.equal(info.hasDeadline, false);
            assert.equal(info.remaining, null);
            assert.equal(info.progress, 0);
            assert.equal(info.overdue, false);
        }
        h.context.renderSlaBanner(row);
        assert.doesNotMatch(h.banner.innerHTML, /15\/15|quedan 0|class="progress/);
    });
}

test('cero días en la fecha límite significa vence hoy, no vencido', () => {
    const h = harness();
    const row = thesis(light(0, { is_due_today: true }));
    const info = h.info(row);
    assert.match(info.label, /^Vence hoy/);
    assert.doesNotMatch(info.label, /vencido|quedan 0/i);
    assert.equal(info.overdue, false);
    assert.equal(info.progress, 100);
    assert.equal(h.context.businessDaysInfo(row).label, h.context.supervisionDeadline(row).label);
});

test('cero sin fecha no permite deducir que venció ni que vence hoy', () => {
    const h = harness();
    const info = h.info(thesis({ remaining_days: 0, is_overdue: false }));
    assert.equal(info.overdue, false);
    assert.doesNotMatch(info.label, /vencido|vence hoy/i);
});

test('cero días hábiles antes de una fecha de fin de semana muestra la fecha límite', () => {
    const h = harness();
    const info = h.info(thesis(light(0, {
        due_date: '2026-12-06', from_date: '2026-12-04', is_due_today: false,
    })));
    assert.match(info.label, /límite 2026-12-06/);
    assert.doesNotMatch(info.label, /vence hoy|vencido/i);
});

test('vencimiento con cero días hábiles de retraso no inventa un día', () => {
    const h = harness();
    const info = h.info(thesis(light(0, {
        state: 'VENCIDO', color: 'VENCIDO', is_overdue: true,
    })));
    assert.equal(info.label, 'Plazo vencido');
    assert.equal(info.overdue, true);
    assert.equal(info.risk, false);
});

test('retraso no produce 17/15 ni porcentajes fuera de rango', () => {
    const h = harness();
    const info = h.info(thesis(light(0, {
        state: 'VENCIDO', is_overdue: true, overdue_days: 2,
    })));
    assert.match(info.label, /2 días hábiles de retraso/);
    assert.doesNotMatch(info.label, /17\/15/);
    assert.equal(info.progress, 100);
});

test('un día restante conserva singular y las dos vistas muestran lo mismo', () => {
    const h = harness();
    const row = thesis(light(1, { due_date: '2026-12-03', is_due_today: false }));
    const info = h.info(row);
    assert.match(info.label, /queda 1$/);
    assert.equal(h.context.businessDaysInfo(row).label, h.context.supervisionDeadline(row).label);
});

test('un APROBADO global con revisión activa de Sustentación no oculta su plazo', () => {
    const h = harness();
    const row = thesis(light(7, {
        state: 'EN_PLAZO', due_date: '2026-12-11', is_due_today: false,
    }), 'APROBADO');
    assert.equal(h.info(row).hasDeadline, true);
    assert.match(h.info(row).label, /quedan 7/);
    assert.equal(h.context.computeUrgency(row).days, 7);
});

for (const status of ['SUSTENTADO', 'RECHAZADO']) {
    test(`${status} no muestra cuenta activa aunque llegue un semáforo antiguo`, () => {
        const h = harness();
        const info = h.info(thesis(light(0, { state: 'VENCIDO' }), status));
        assert.equal(info.hasDeadline, false);
        assert.equal(info.overdue, false);
        assert.doesNotMatch(info.label, /quedan|15\/15/);
    });
}

test('detalle usa fecha del semáforo y no una propiedad inexistente de tesis', () => {
    const h = harness();
    const row = thesis(light(0, { is_due_today: true, due_datetime: '2026-12-02 23:59' }));
    h.context.renderSlaBanner(row);
    assert.match(h.banner.innerHTML, /2026-12-02 23:59/);
    assert.match(h.banner.innerHTML, /Vence hoy/);
});

test('compatibilidad de deadlineState no inventa plazo cuando no hay datos', () => {
    const h = harness();
    assert.equal(h.context.UI.deadlineState(null, 15).label, 'Sin plazo asignado');
    assert.doesNotMatch(h.context.UI.deadlineState(0, 15).label, /vencido/i);
});
