# Pruebas locales — Modal de Acta

Desde la raíz del proyecto:

```powershell
node --test tools/tests/agenda-acta.test.cjs
node --check frontend/secretaria/agenda.js
C:\xampp\php\php.exe -l frontend/secretaria/agenda.php
```

## Verificación en navegador

Con el runner de la skill `browser-automation` ya instalado:

```powershell
node C:\Users\Computador\.claude\skills\browser-automation\browser.mjs about:blank --script tools/tests/agenda-acta.browser.mjs
```

La prueba utiliza el HTML y JavaScript reales y el CSS compilado de
`frontend/assets/css/app.css`, pero simula las respuestas de la API.
No necesita sesión PHP, no contacta PostgreSQL ni registra actas reales.

Verifica cero, una, dos y tres aprobaciones de Sustentación, error de API,
registro simulado, consulta de solo lectura y ausencia de desbordamiento
horizontal en móvil. Guarda una captura en
`C:\Users\Computador\AppData\Local\Temp\opencode\qa-acta-modal.png`.

Las pruebas Node también cubren reservas, cargos/docentes repetidos,
respuestas tardías, cierre del modal, validación de campos y doble clic.

Esta entrega corrige la interfaz del modal. No reemplaza las validaciones
del backend ni corrige todavía el quorum global de cierre del expediente;
ese ajuste corresponde a una entrega independiente.

## Observaciones preliminares del jurado (entrega 2)

```powershell
py -3 -m pytest backend/tests/test_jury_observation_drafts.py -q
node C:\Users\Computador\.claude\skills\browser-automation\browser.mjs about:blank --script tools/tests/jurado-observaciones.browser.mjs
```

La prueba backend usa la configuración SQLite temporal de la suite. La
prueba de navegador usa la vista PHP y el JS reales con una API simulada,
sin iniciar Flask ni contactar la base activa.

Comprueba múltiples observaciones antes de dictaminar, permisos del jurado,
vencimiento, protección de ciclos anteriores y eliminación persistente de
notas preliminares. En navegador verifica también que un error de eliminación
no borre la nota de pantalla, la persistencia simulada tras recargar y el modo
de solo lectura después de emitir el dictamen.

La captura se guarda en
`C:\Users\Computador\AppData\Local\Temp\opencode\qa-jurado-observaciones.png`.

## Plazos y semáforos (entrega 3)

```powershell
py -3 -m pytest backend/tests/test_deadline_consistency.py -q
node --test tools/tests/plazos-semaforo.test.cjs tools/tests/agenda-acta.test.cjs
node C:\Users\Computador\.claude\skills\browser-automation\browser.mjs about:blank --script tools/tests/plazos-secretaria.browser.mjs
```

Comprueba que la ausencia de plazo no se convierta en cero, la diferencia
entre vencer hoy y estar vencido, el instante exacto de cierre, feriados,
fines de semana, reservas y fases antiguas. Compara listado, detalle, flujo,
reportes, indicadores y alertas de vencimiento.

El vencimiento es el `due_date` persistido. No se recalculan ni desplazan
fechas históricas; los instantes se comparan con la convención UTC sin zona
que ya usa el bloqueo del backend. La verificación institucional de la zona
horaria y del calendario cargado sigue siendo parte de la puesta en producción.

La prueba de navegador no contacta la base activa y guarda
`C:\Users\Computador\AppData\Local\Temp\opencode\qa-plazos-secretaria.png`.
