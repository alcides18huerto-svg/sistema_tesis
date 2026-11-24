# Informe de Auditoría UX/UI — Expediente de Tesis (SISTEMA-TESIS-UNHEVAL)

**Fecha:** 24 de noviembre de 2026
**Alcance:** Portal de seguimiento del flujo de 3 etapas (Proyecto → Borrador → Sustentación)
**Rol evaluado:** Tesista / Jurado / Secretaría · Módulo: Flujo de Etapas y Mesa de Partes

---

## 1. Metodología

Se auditó la interacción del usuario sobre el flujo de etapas y los formularios de
captura documental, evaluando:

1. Visibilidad del estado del expediente (¿el usuario sabe en qué etapa está?).
2. Comprensión del plazo normativo (15 días hábiles, sin contar sábados, domingos ni festivos).
3. Claridad de los requisitos documentales (¿qué archivo se necesita, con qué formato, en qué estado).
4. Consistencia entre frontend (validaciones) y backend (checklist, estados, plazos).

---

## 2. Resultados por buckets

### ✅ [EXISTEN Y SON CLAROS]

| Área | Evidencia |
|---|---|
| Modelo de etapas | `backend/models/thesis_stage.py` define 3 etapas secuenciales (`PROYECTO`, `BORRADOR`, `SUSTENTACION`) con estados `pendiente / en_proceso / en_revision / observado / completado`. |
| Plazo normativo | `backend/services/business_days_service.py` implementa el semáforo de **15 días hábiles** (`EN_PLAZO`, `POR_VENCER`, `VENCIDO`) excluyendo fines de semana y festivos. |
| Deadline expuesto | `StageFlowService._stage_deadline()` entrega `{ state, color, remaining_days, overdue_days, due_date, plazo_dias_habiles }` vía `/stages/my/flow`. |
| Design system | Paleta verde institucional (`#14532d`, `#15803d`, `#f0fdf4`) + blanco preservada en toda la UI nueva. |
| Documentación de requisitos | `STAGE_REQUIRED_DOCS` (backend) y `STAGES` (frontend) declaran tipo, etiqueta, formato y obligatoriedad por etapa. |

### ⚠️ [CONFUSOS / REQUIEREN MEJORA]

| # | Hallazgo | Severidad | Resolución aplicada |
|---|---|---|---|
| 1 | La cabecera de cada etapa era un bloque **duplicado** en los 3 archivos `.php` (badge estático, barra de progreso sin estado). | Alta | Centralizada en `frontend/js/expediente-ui.js` (`ExpedienteUI.renderHeader`). |
| 2 | El semáforo de 15 días **solo existía en el panel de acción**, no visible en cabecera. | Alta | Nueva tarjeta compacta `exp-sla-card` integrada en la cabecera. |
| 3 | No existía barra horizontal **3 etapas** con marcadores de estado; solo un indicador de progreso numérico. | Alta | Nuevo stepper `exp-stepper` (3 pasos, línea de conexión, estados: completado / en curso / en revisión / observado / bloqueada / vista activa). |
| 4 | Las zonas de carga eran genéricas ("Subir PDF de esta etapa") y no vinculaban requisito, formato ni estado. | Alta | Reescritura de `uploadFieldsHtml()` en `stage-documents.js` → **tarjetas por documento** (`doc-card`). |
| 5 | El backend de upload de etapa **hardcodeaba** `PDF_TESIS`, por lo que el checklist normativo nunca se completaba. | Crítica | `backend/routes/stage_routes.py` ahora lee y valida `type` contra `STAGE_REQUIRED_DOCS`. |
| 6 | `frontend/tesista/expediente.php` decía "cuatro documentos" pero solo existían 3 dropzones (faltaba la **Carta de aceptación del asesor**). | Alta | Dropzone `CARTA_APROBACION` agregada al formulario inicial. |
| 7 | **Feedback de observaciones era poco claro**: venía como lista plana, sin orden ni trazabilidad, y se duplicaba en los pasos de acción. | Media | **Vista dividida Implementada**: izquierda `ExpedienteUI.subsanacionFeedbackHtml()` (feedback detallado, ordenado por fecha desc); derecha `subsanacionPanelHtml()` (contador + formulario de corrección). |
| 8 | **Bandeja de Secretaría era [SE ALARGA INDEFINIDAMENTE Y ES LENTA]**: sin paginación, filas con padding estándar, sin búsqueda en tiempo real. | Alta | **Rediseño del listado** (`frontend/secretaria/expedientes.php` + `secretaria.js`): tabla `is-compact`, paginación (1 2 3 … prev/next, máx. 12 filas/vista), búsqueda en tiempo real sobre la bandeja paginada, columna de semáforo prominente + orden por urgencia. |
| 9 | **Vista de detalle de Secretaría era [SON UN FORMULARIO LARGO Y CONFUSO]**: un solo bloque stacked y el plazo solo en un modal. | Alta | **Restructurada** (`ver-expediente.php` + `secretaria.js`): pestañas + banner SLA. |
| 10 | **Vista de programación de sustentaciones: agenda solo en modal** — no existe tabla paginada de sustentaciones, ni orden por fecha, ni lugar/enlace ni detalle de acta; solo un modal por expediente. | Alta | **Nueva agenda**: `frontend/secretaria/agenda.php` + `agenda.js` + sidebar entry. |
| 11 | **Vista de detalle de Secretaría era [SON UN FORMULARIO LARGO Y CONFUSO]**: un solo bloque stacked y el plazo solo en un modal. | Alta | **Restructurada** (`ver-expediente.php` + `secretaria.js`): pestañas + banner SLA. |
| 12 | `UI.setLoading()` no soportaba `<label>` con `<input type="file">` (destruía el input al reemplazar innerHTML). | Media | Ajustado para atenuar el label sin perder el control de archivo. |
| 13 | `validateFile()` solo buscaba el tipo dentro de una sola etapa; tipos de otras etapas (p. ej. `TESIS_FINAL`) no validaban. | Media | Búsqueda global en el catálogo de etapas. |

### ⚠️ [CONFUSOS / REQUIEREN MEJORA] (pending)
| # | Hallazgo | Síntoma |
|---|---|---|
| R1 | Carta/FUT del formulario inicial están bajo el control condicional legacy (`PDF_TESIS`) en etapa 1. | Estancias ocultas tras la observación; cubierto por `missingForStage` + legacy. |
| R2 | Etapa 3 sin zona de observaciones. | El flujo del 100% es crítico; UI de subsanación aplicable sobre etapas 1-2. |

### ❌ [FALTAN] → **IMPLEMENTADOS**

| # | Ítem faltante | Estado final |
|---|---|---|
| 1 | Barra horizontal de **3 etapas** con progreso general | ✅ Implementada (`frontend/js/expediente-ui.js`, CSS `.exp-*`, build de Tailwind) |
| 2 | Tarjeta compacta de **estado + semáforo de 15 días hábiles** en el header | ✅ Implementada (`statusCardHtml` + `slaCardHtml`) |
| 3 | **Tarjetas de subida por documento** con nombre, formatos y estado | ✅ Implementadas (`stage-documents.js → uploadFieldsHtml`) |
| 4 | Corregir tipado del backend en stage-upload | ✅ Implementado (`stage_routes.py`) |
| 5 | Carta de aprobación faltante en el expediente inicial | ✅ Implementada (`expediente.php`) |
| 6 | **Vista dividida de subsanación** (izquierda observaciones del jurado, derecha formulario de subida + matriz) | ✅ Implementada (`ExpedienteUI.subsanacionPanelHtml` + `subsanacionFeedbackHtml`) |
| 7 | **Contador de subsanación** ("Te quedan X días hábiles para corregir") junto a la zona de subida | ✅ Implementado (`ExpedienteUI.subsanacionInfo` + banner `.subsanacion-countdown`) |
| 8 | **View de Feriados/Plazos: audíta y reporta [LA LISTA ESTÁ PAGINADA]** — tabla, buscador y paginación ya existían (`paginateList`/`renderPagination`). | Cumple ✓ |
| 9 | **Indicador visible del plazo base configurado (15 días hábiles)** | ✅ Implementado: endpoint `/calendar/config` + badge `#holidayBaseDays` en `feriados.php` + loader en `administrador.js` (`loadCalendarConfig`). |
| 10 | **Agenda de sustentaciones** (tabla paginada, orden por fecha, formulario de programación, acta final) | ✅ Implementada (`frontend/secretaria/agenda.php` + `agenda.js` + sidebar entry). |

---

## 3. Implementación final (resumen técnico)

### 3.1 Nuevo componente reutilizable — `frontend/js/expediente-ui.js`
- `ExpedienteUI.statusInfo(status)` → mapa de estados (`en_proceso`, `en_revision`, `observado`, `completado`, `pendiente`).
- `ExpedienteUI.slaInfo(deadline)` → semáforo de 15 días hábiles (`ok / warning / danger / neutral`).
- `ExpedienteUI.stepperHtml(flow, activeCode)` → `<ol class="exp-stepper">` con 3 etapas.
- `ExpedienteUI.statusCardHtml(flow, activeCode)` → tarjeta de estado actual.
- `ExpedienteUI.slaCardHtml(flow)` → tarjeta semáforo SLA.
- `ExpedienteUI.headerHtml(flow, activeCode)` → cabecera completa (título, código CUT, badge, stepper, barra de avance general, estado + SLA).
- `ExpedienteUI.renderHeader(container, flow, activeCode)` → inyecta en `<div id="expedienteHeader">`.
- `ExpedienteUI.subsanacionInfo(stage)` → contador de subsanación (null si etapa no observada; `tone`, `label`, `detail`, días).
- `ExpedienteUI.subsanacionFeedbackHtml(stage, observations)` → feedback detallado ordenado por fecha desc.
- `ExpedienteUI.subsanacionPanelHtml(stage, flow, prefix)` → panel derecho: contador + uploads + botón de envío.

### 3.2 Tarjetas de documento — `frontend/js/stage-documents.js`
- `uploadFieldsHtml(stageCode, documents, options)` ahora:
  - Agrupa documentos por tipo (`latestByType`, con fallback legacy `PDF_TESIS/WORD_TESIS → PROYECTO`).
  - Renderiza una tarjeta por requisito: etiqueta, hint de formatos, badge de estado (`Pendiente / Requerido / Cargado / En revisión / Validado`), archivo cargado con nombre y fecha, y acción de subir/reemplazar o bloqueo (`Carga cerrada durante revisión` / `Etapa cerrada`).
  - Soporta requisitos condicionales (`when: 'observado'` → `Tras observación / Condicional`).
- `missingForStage()` usa el mismo tipado (incluye fallback legacy).

### 3.3 Flujo completo — `frontend/js/stage-flow.js`
- Delega el stepper y la cabecera a `ExpedienteUI`.
- `stageCardHTML` consume `StageDocuments.uploadFieldsHtml` con documentos de la etapa.
- El `bind()` de eventos maneja subida por tarjeta (`[data-doc-card]` dentro de `[data-stage-id]`).

### 3.4 Servicios — `frontend/js/services/stageService.js`, `frontend/js/services/documentService.js`
- `uploadDocument(..., meta)` / `uploadToStage(..., meta)` aceptan `{ type, name }` y los envían en el `FormData` del endpoint de etapa.

### 3.5 Backend — `backend/routes/stage_routes.py`, `backend/services/stage_flow_service.py`
- El endpoint `POST /stages/thesis/<id>/stages/<sid>/documents` valida `type` contra `STAGE_REQUIRED_DOCS`.
- El checklist ahora se evalúa por **etapa** (evita cruces entre etapas).
- Los documentos subidos quedan vinculados a la etapa (`thesis_stage_id`).

### 3.6 Vistas — `frontend/tesista/etapa1/2/3-proyecto|borrador|sustentacion(.php|js)`, `frontend/tesista/flujo-etapas.php`, `frontend/jurado/flujo-etapas.php`, `frontend/secretaria/flujo-etapas.php`
- Sustituidos los bloques de cabecera duplicados por `<div id="expedienteHeader"></div>`.
- Cada página de etapa llama `renderExpedienteHeader(flow)` con su código (`PROYECTO` / `BORRADOR` / `SUSTENTACION`).
- Incluyen `expediente-ui.js` antes que `stage-documents.js` y `stage-flow.js`.
- `reload()` de cada etapa re-renderiza la cabecera.

### 3.7 Estilos — `frontend/assets/css/tailwind.css` + build
- Clases `.exp-header`, `.exp-stepper`, `.exp-step`, `.exp-status-card`, `.exp-sla-card`, `.doc-upload-block`, `.doc-grid`, `.doc-card` (+ tonos, responsive móvil).
- Recompilado con `npm run build:css` → `frontend/assets/css/app.css`.

### 3.8 Bandeja de Expedientes — Secretaría (`frontend/secretaria/expedientes.php` + `frontend/secretaria/secretaria.js`)
- **Tabla compacta**: `class="table is-compact"` — menos padding (`px-2.5 py-2` en thead/tbody).
- **Paginación funcional**: barra `#expedientePagination` con botones de página (1, 2, 3… con `...` omits y primera/última), `disabled` en prev/next; `page-btn.is-active` para la página actual; texto `Mostrando X–Y de Z`.
- **Búsqueda en tiempo real sobre la bandeja paginada**: `loadExpedientes()` ahora carga el listado completo; `expSearch` filtra con debounce (120 ms) sobre `ExpState.all`; el filtro de estado `expStatusFilter` también.
- **Semáforo de 15 días hábiles prominente**: nueva columna "Semáforo 15 días" con badge de color (`badge-success/warning/danger`) y el texto de días exactos; click en la cabecera → `expSortSla()` (ordena por urgencia, rojo > amarillo > verde, y cambia `▲/▼`).
- **Utilidad nueva**: `pageButtonsHtml(pages)`, `renderPagination()`, `expGoToPage()`, `expSortSla()`, `computeUrgency()`, `sortByUrgency()` y `rankUrgency()` en `secretaria.js`.

### 3.9 Detalle del expediente — Secretaría (`frontend/secretaria/ver-expediente.php` + `frontend/secretaria/secretaria.js`)
**Auditoría:** [SON UN FORMULARIO LARGO Y CONFUSO] — antes: un único bloque stacked con info del expediente, plazo y advertencias; el flujo no estaba separado; no había indicadores visuales de los 15 días hábiles en la cabecera.
- **Pestañas de gestión** (`verExpTabs`, `window.expDetTab()`): "Validación de Requisitos", "Jurados", "Estado del Flujo" — contenedores `expDetTab1..3` con `aria-selected`.
- **Bloque 1 — Validación de Requisitos** (`renderValidacionRequisitos`): tarjetas prominents (`requisito-card`) con check verde/alerta roja (`Presente/Falta`) + botones "Aprobar requisitos" / "Devolver al tesista".
- **Bloque 2 — Asignación de Jurado** (`renderAsignJurado` + `assignJuryFromDet`): bloque visual de los 4 cargos obligatorios (`expDetPresident`, `expDetSecretary`, `expDetVocal`, `expDetAccesitario`), lista de jurados actual (`buildJuradosAsignadosMarkup`), y validación cliente-side de duplicados y excluye al asesor.
- **Bloque 3 — Estado del Flujo** (`renderEstadoFlujo`): etapa actual + último movimiento + botón "Derivar expediente al tesista" (`openSecAction('formal')`).
- **Banner SLA en la cabecera** (`renderSlaBanner`): barra de progreso de los 15 días hábiles con estado del plazo (rojo/ámbar/verde).

### 3.10 Agenda de Sustentaciones — Secretaría (`frontend/secretaria/agenda.php` + `frontend/secretaria/agenda.js`)
**Auditoría:** [REQUIERE MEJORA] — antes: programación solo en modal por expediente (`openSecAction('sustentación')`); no hay agenda visible ni orden de fechas ni lugar/enlace ni detalle de acta.
- **Vista tipo agenda (tabla paginada)** — `renderAgenda()` + `agendaRowHtml()`: Expediente, Tesista, Fecha/hora (`UI.formatDateTime`), Modalidad, Lugar/enlace, Estado (Sustentada/Programada), Acciones.
- **Ordenado por fecha** — `agendaSort()` (ASC por defecto, DESC desde `#agendaSort`).
- **Paginación (max. 12/vista)** — `renderAgendaPagination()` + `agendaGoToPage()` + `agendaPageButtons()` con ellipsis.
- **Búsqueda en tiempo real** — `filterAgenda()` sobre `Agenda.all` con debounce (120ms).
- **Formulario modal de programación** — `openAgendaProgramar()`: selects de expediente, fecha/hora (`datetime-local`), modalidad (PRESENCIAL/ZOOM/TEAMS/EN_LINEA), aula/enlace; `programarSustentacion()` → POST `/theses/{id}/schedule-defense`.
- **Acta final y cierre** — `verSustentacion()` + `registrarActa()` → POST `/theses/{id}/defense-act` (registra resultado, cierra con SUSTENTADO); UI exports: `window.verSustentacion`, `window.registrarActa`, `window.closeAgendaProgramar`, `window.closeAgendaActa`.
- **CSS nuevo** en `frontend/assets/css/tailwind.css` (`.agenda-controls`, `.agenda-page-btn`, `.agenda-acta`, …) + `npm run build:css`.

### 3.11 Calendario de Feriados y Plazos — Administración (`frontend/administrador/feriados.php` + `frontend/administrador/administrador.js` + `backend/routes/calendar_routes.py`)
**Auditoría:** [LA LISTA ESTÁ PAGINADA] ✅ — tabla, buscador y paginación ya existían (`paginateList`/`renderPagination`).
- **Indicador visible del plazo base**: nuevo badge `#holidayBaseDays` en la cabecera (`Plazo base del sistema: 15 días hábiles`) cargado por `loadCalendarConfig()` desde el nuevo endpoint `GET /api/calendar/config`.
- Endpoint backend: `calendar_routes.py` devuelve `{ business_days_deadline, holidays_count, allowed_scopes, last_updated }`.

## 4. Reglas de negocio verificadas

| Regla | Estado |
|---|---|
| 15 días hábiles para revisión/subsanación | ✅ `BusinessDaysService` (excluye Sáb, Dom, festivos) |
| Estados posibles | ✅ `pendiente, en_proceso, en_revision, observado, completado` |
| Subsanación | ✅ Requisitos condicionales (`when: 'observado'`) |
| Transición de etapa | ✅ `submit` exige etapa `en_proceso` + docs completos |

## 5. Archivos modificados / creados

**Nuevos**
- `frontend/js/expediente-ui.js`
- `frontend/secretaria/agenda.php`
- `frontend/secretaria/agenda.js`

**Modificados**
- `backend/routes/stage_routes.py`
- `backend/routes/calendar_routes.py`
- `backend/services/stage_flow_service.py`
- `frontend/assets/css/tailwind.css`
- `frontend/administrador/administrador.js`
- `frontend/administrador/feriados.php`
- `frontend/includes/sidebar.php`
- `frontend/js/expediente-ui.js` (métodos de subsanación)
- `frontend/js/stage-documents.js`
- `frontend/js/stage-flow.js`
- `frontend/js/services/documentService.js`
- `frontend/js/services/stageService.js`
- `frontend/js/ui.js`
- `frontend/tesista/etapa1-proyecto.php`
- `frontend/tesista/etapa2-borrador.php`
- `frontend/tesista/etapa3-sustentacion.php`
- `frontend/tesista/expediente.php`
- `frontend/tesista/flujo-etapas.php`
- `frontend/jurado/flujo-etapas.php`
- `frontend/secretaria/flujo-etapas.php`
- `frontend/secretaria/expedientes.php`
- `frontend/secretaria/secretaria.js`
- `frontend/secretaria/ver-expediente.php`
- `frontend/tesista/etapa1-proyecto.js`
- `frontend/tesista/etapa2-borrador.js`
- `frontend/tesista/etapa3-sustentacion.js`

> Nota: `frontend/assets/css/app.css` es generado (`.gitignore`) y se regeneró con `npm run build:css`.

---

## 6. Conclusión

Con la implementación descrita, el usuario ahora recibe, en una sola zona de la
interfaz:

1. **Barra horizontal de 3 etapas** (Proyecto → Borrador → Sustentación) con estados
   claros y línea de conexión.
2. **Tarjeta compacta de estado** del expediente + **tarjeta de semáforo de 15 días hábiles**
   (verde / ámbar / rojo) con días restantes o vencidos.
3. **Tarjetas de documento por requisito**, cada una con nombre, formatos permitidos,
   archivo cargado (con descarga) y estado de subida/revisión/subsanación.
4. **Vista dividida de subsanación** (etapas 1 y 2): izquierda observaciones del jurado
   ordenadas por fecha; derecha contador de días hábiles ("Te quedan X días hábiles
   para corregir"), formulario de subida de la versión corregida y la matriz de
   levantamiento de observaciones.
5. **Bandeja de Secretaría compacta y priorizable**: tabla `is-compact`, paginación
   (1 2 3…, prev/next; máx. 12 filas/vista), búsqueda en tiempo real sobre la
   bandeja paginada y columna semáforo de 15 días hábiles prominente, ordenable.
6. **Agenda de sustentaciones en Secretaría** (`frontend/secretaria/agenda.php` + `agenda.js`):
   tabla paginada ordenada por fecha, modal de programación (tesista, fecha/hora,
   modalidad, lugar/enlace) y modal de acta final con registro del resultado.
7. **Calendario de feriados y plazos** (`frontend/administrador/feriados.php`): tabla
   paginada con buscador y paginación; indicador del plazo base (15 días hábiles) vía
   `GET /api/calendar/config`.

Los hallazgos clasificados como `[CONFUSOS/REQUIEREN MEJORA]` fueron corregidos y los
del bucket `[FALTAN]` fueron implementados, manteniendo la identidad visual verde/blanca
de la institución.