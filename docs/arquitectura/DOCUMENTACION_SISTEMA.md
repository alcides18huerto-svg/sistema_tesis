# Sistema de Tesis UNHEVAL — Documentación funcional y técnica

> **Versión documentada:** estado del repositorio al 2026-10-21.
> **Alcance:** cómo está construido el sistema, qué hace cada pestaña, cómo se
> encadenan los algoritmos del backend y qué archivos están fuera de lugar o sin uso.

---

## 1. Resumen ejecutivo

Sistema para gestionar el ciclo completo de una tesis en la UNHEVAL bajo la
norma de **15 días hábiles** de revisión por jurado.

| Capa              | Tecnología                                       | Rol                                                                 |
| ----------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| Presentación      | PHP 8 + HTML + Tailwind compilado + JS (Vanilla) | Renderiza páginas por rol, guarda la sesión en `$_SESSION`          |
| Puente            | `proxy.php` + `api_token.php`                    | Reenvía peticiones AJAX a Flask (puerto 80 → 5000) e inyecta el JWT |
| Lógica de negocio | Flask + Flask-JWT-Extended + SQLAlchemy          | API REST `/api/*`, permisos por rol, motor de plazos                |
| Datos             | PostgreSQL (SQLite en pruebas)                   | 13 tablas + archivos en `backend/uploads/documents`                 |
| Analítica         | scikit-learn, pandas, NumPy, NLP propio          | Predicción de aprobación, similitud, revisión con IA                |

**Idea central:** el frontend nunca habla con Flask directamente ni guarda el
token. Todo pasa por Apache (proxy) y el JWT se pide a demanda en memoria.

---

## 2. Cómo funciona el sistema en conjunto

### 2.1 Arranque

```
npm start  →  scripts/dev.ps1  →  (1) Tailwind en watch
                                  (2) python -m backend.app  (0.0.0.0:5000)
Apache XAMPP  →  http://localhost/SISTEMA-TESIS-UNHEVAL/frontend/index.php
```

`backend/app.py::create_app()` monta extensiones, cabeceras de seguridad,
manejadores de error, **11 blueprints** y 3 rutas de autenticación con
rate-limit (`/api/auth/login`, `forgot-password`, `reset-password`).

### 2.2 Flujo de una petición (login + cualquier pantalla)

```
Navegador (PHP page)
  │ 1. index.php → login_process.php (PHP) → cURL a Flask /api/auth/login
  │ 2. Flask valida hash scrypt + políticas de bloqueo → devuelve JWT
  │ 3. PHP guarda en $_SESSION: token, email, role, user_id, redirect
  │ 4. Redirige al dashboard del rol (redirect_map)
  ▼
Página protegida (includes/header.php)
  │ 5. Valida $_SESSION; si el módulo no corresponde al rol → 403
  │ 6. Inyecta <meta name="user-session"> (identidad SIN token)
  ▼
JS de la página (api.js)
  │ 7. api.get('/theses/') → proxy.php?path=/theses/
  │ 8. proxy.php añade "Authorization: Bearer <token de sesión>" con cURL
  │ 9. Flask: token_required → usuario real desde BD → rol real desde BD
  │10. Respuesta JSON → JS pinta la vista (UI.* helpers)
```

Puntos clave de seguridad:

- **Sesión en PHP (cookie HttpOnly, SameSite=Lax)**; el JWT nunca se guarda en
  `localStorage` ni se imprime en el HTML.
- **El rol del JWT es solo caché.** `backend/utils/decorators.py` recarga
  usuario y rol desde la BD en cada petición (detecta usuarios desactivados).
- **Anti-IDOR centralizado** en `backend/utils/access_control.py`:
  `can_access_thesis`, `can_access_document`, `can_access_evaluation`,
  `can_modify_observation`, `can_manage_jury`.
- **Cabeceras**: `nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store`
  en `/api/*`; errores 404/405/413/500 devueltos como JSON sin stack trace.
- **Revocación de JWT**: blocklist en memoria (`_REVOKED_JTI`) usada en logout.
- **Límite de subida**: 20 MB (`MAX_CONTENT_LENGTH`).

### 2.3 Modelo de datos

```
roles ──< users ──1:1── students ──< theses ──< documents
                 └─1:1── teachers ──< juries ──1:1── evaluations ──< observations
                                    theses ──1:1── dictamenes
users ──< notifications
holidays · audit_logs · ai_predictions
```

Estados de `theses.status`: `REGISTRADO → EN_REVISION → APROBADO | RECHAZADO`
(`OBSERVADO` se usa a nivel de `evaluations`).

### 2.4 El algoritmo normativo (núcleo del negocio)

**Archivo:** `backend/services/business_days_service.py`
**Constantes:** `backend/utils/constants.py` (`WORKING_DAYS_DEADLINE = 15`,
`WARNING_DAYS_URGENT = 2`, `WARNING_DAYS_ALERT = 5`).

1. `get_holidays_set()` — carga todos los feriados de la tabla `holidays`.
2. `calculate_due_date(start, 15)` — avanza día a día; descarta sábados
   (`weekday() >= 5`) y feriados; se detiene al sumar 15 hábiles.
3. `count_remaining_business_days(due, hoy)` — cuenta hábiles entre hoy y el
   vencimiento (0 si ya venció).
4. `get_traffic_light_status()` — semáforo:

| Días restantes | Color      | Badge       |
| -------------- | ---------- | ----------- |
| 0              | `VENCIDO`  | 🔴 Vencido  |
| ≤ 2            | `ROJO`     | 🔴 Crítico  |
| ≤ 5            | `AMARILLO` | 🟡 Alerta   |
| > 5            | `VERDE`    | 🟢 En plazo |

**Dónde se aplica:**

- `thesis_service.assign_juries()` — al asignar la terna fija `due_date =
hoy + 15 hábiles` y crea una `Evaluation` por jurado (estado `PENDIENTE`),
  pasa la tesis a `EN_REVISION` y notifica al docente.
- `thesis_routes.get_thesis_detail()` — adjunta `traffic_light` solo si la tesis
  no está dictaminada (`APROBADO`/`RECHAZADO` no tienen plazo).
- `report_routes.get_traffic_light_report()` — semáforo global para reportes.
- `evaluation_service.get_overdue_evaluations()` — evaluaciones vencidas.

### 2.5 El algoritmo de dictamen

**Archivo:** `backend/services/evaluation_service.py`

```
start_evaluation()      PENDIENTE → EN_CURSO
add_observation()       registra Observation + estado OBSERVADO + notifica al tesista
complete_evaluation(result):
    si resultado ∉ {APROBADO, OBSERVADO, RECHAZADO} → error
    si ya es terminal (APROBADO/RECHAZADO)        → error (inmutable)
    guarda resultado y completed_date
    si TODAS las evaluaciones de la tesis son terminales:
        tesis.status = RECHAZADO si alguna lo está; si no APROBADO
    notifica al tesista
```

### 2.6 El algoritmo de conformación de la terna (categorías docentes)

**Regla de negocio:**

| Categoría docente | Comportamiento | Rol en la terna |
| --- | --- | --- |
| `PRINCIPAL` | **Siempre revisa.** Todos los principales activos integran la terna. La plena docente contempla **7 principales**. | `PRESIDENTE`, `SECRETARIO`, `VOCAL` (obligatorios) |
| `AUXILIAR` | Se elige **1 al azar**. | `ASESOR` (obligatorio) |
| `AUDITOR` | Se elige **1 al azar**. | `AUDITOR` (obligatorio) |

**Mínimo por terna: 5 miembros** = 3 principales (roles obligatorios) + 1 auxiliar + 1 auditor.

**Archivos:**

| Archivo | Responsabilidad |
| --- | --- |
| `backend/models/teacher.py` | Columna `category` (con default `AUXILIAR`) |
| `backend/utils/constants.py` | Categorías, roles `ASESOR`/`AUDITOR`, `THESIS_PRINCIPALS_COUNT = 7`, `THESIS_MIN_JURIES = 5` |
| `backend/services/teacher_service.py` | `normalize_category`, `category_of`, `count_by_category`, `propose_committee(seed)` |
| `backend/routes/jury_routes.py` | `GET /api/juries/committee-suggestion` (propuesta, no persiste) |
| `backend/routes/thesis_routes.py` | Validación real al asignar (`POST /thesis/<id>/assign-jury`) |
| `database/migrations/2026_add_teacher_category.sql` | Migración + índice + CHECK |

**Algoritmo `propose_committee(seed)`** (determinista si se pasa `seed`):

1. Toma solo docentes con usuario activo.
2. **PRINCIPAL**: los ordena por `id` y los coloca todos en la terna; los tres
   primeros reciben `PRESIDENTE`, `SECRETARIO`, `VOCAL` (los demás, `VOCAL`).
3. **AUXILIAR**: `rng.choice()` sobre los auxiliares → rol `ASESOR`.
4. **AUDITOR**: `rng.choice()` sobre los auditores → rol `AUDITOR`.
5. Verifica que no haya repetidos (una persona no puede ocupar dos roles).
6. Devuelve `main`, `extras`, `warnings` y `missing` — **nunca escribe en BD**.

**Validación al confirmar** (`assign_jury`):

- `PRESIDENTE`/`SECRETARIO`/`VOCAL` **deben** ser de categoría `PRINCIPAL`.
- El rol `ASESOR` **debe** ser `AUXILIAR`; el rol `AUDITOR` **debe** ser `AUDITOR`.
- Obligatorios los 5 roles; máximo 5 miembros; sin docentes repetidos.
- Si pasa, `ThesisService.assign_juries()` crea los 5 `Jury` + 5 `Evaluation`
  con vencimiento a 15 días hábiles y notifica a cada docente.

**Compatibilidad:** el payload antiguo (`president_id`/`secretary_id`/`vocal_id`)
se sigue aceptando para leer, pero ahora falla en 400 porque la terna exige
auxiliar y auditor. El frontend ya envía la lista completa `juries`.

### 2.7 El algoritmo de la IA

| Capacidad                | Módulo                                                    | Cómo funciona                                                                                                                                 |
| ------------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Predicción de aprobación | `ai/sklearn/supervised.py`                                | Random Forest con features `(nº observaciones, días transcurridos, área)`, entrena con histórico (`/ai/train/historical`) o CSV (`/ai/train`) |
| Similitud / plagio       | `ai/nlp/text_analysis.py` + `services/text_extraction.py` | Extrae texto del PDF/DOCX, lo compara con el corpus cacheado en `ai/data/cache` (Jaccard/TF-IDF)                                              |
| Estructura de tesis      | `ai/nlp/structure.py`                                     | Verifica secciones obligatorias (resumen, objetivos, metodología, conclusiones…)                                                              |
| Palabras clave           | `ai/nlp/text_analysis.py`                                 | Frecuencia de términos + stopwords                                                                                                            |
| Clustering               | `ai/sklearn/unsupervised.py`                              | K-Means sobre expedientes                                                                                                                     |
| Estadística              | `ai/pandas/data_analysis.py`, `ai/statistics`             | Descriptivos, distribución de dictámenes                                                                                                      |
| Redes                    | `ai/tensorflow`, `ai/pytorch`                             | Demostraciones académicas con datos sintéticos                                                                                                |
| Visión por computadora   | `ai/computer_vision/document_analysis.py`                 | Metadatos/estructura del PDF                                                                                                                  |
| Gráficos                 | `ai/visualization/charts.py`                              | Matplotlib → imágenes para reportes                                                                                                           |

La revisión unificada es `POST /api/ai/review/<thesis_id>`
(`ai_routes.review_thesis`): toma el documento oficial, extrae texto, evalúa
estructura, calcula similitud contra otras tesis, predice aprobación y devuelve
un informe con `warnings`.

### 2.8 Seguridad de acceso

- `role_required(*roles)` / `token_required` en `backend/utils/decorators.py`.
- `login_guard.py`: bloqueo escalonado 3 → 30 s, 1 min, 5 min, 10 min, 30 min,
  1 h y suspensión al 9.º fallo. Administrador puede desbloquear
  (`POST /api/users/<id>/unlock`).
- `password_reset_service.py`: código OTP por correo (TTL, reintentos, reenvío).
- `validators.py`: dominio `@unheval.edu.pe`, **solo PDF** en documentos de
  tesis (extensión + firma real `%PDF-`).

---

## 3. Las pestañas del sistema

### 3.1 Globales (sin sesión o para cualquier rol)

| Pestaña / URL                          | Qué hace                                                  | Implementación                            |
| -------------------------------------- | --------------------------------------------------------- | ----------------------------------------- |
| `index.php` — Iniciar sesión           | Formulario con CSRF; maneja errores de bloqueo/suspensión | `index.php` (572 líneas, estático)        |
| `recuperar.php` — Recuperar contraseña | Solicita OTP y define nueva clave                         | `recuperar.php` + `recuperar_process.php` |
| `logout.php`                           | Destruye sesión PHP y revoca JWT                          | `logout.php`                              |
| `proxy.php`                            | Pasarela cURL hacia Flask; inyecta Authorization          | `proxy.php`                               |
| `api_token.php`                        | Entrega el JWT de la sesión al JS                         | `api_token.php`                           |

### 3.2 ESTUDIANTE (rol `ESTUDIANTE`)

| Pestaña               | URL                          | Qué hace                                                                      | Endpoints                                  |
| --------------------- | ---------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------ |
| **Mi Estado**         | `estudiante/dashboard.php`   | Banner con estado del expediente, documentos oficiales y terna asignada       | `GET /theses/`, `GET /theses/<id>`         |
| **Seguimiento**       | `estudiante/seguimiento.php` | Línea de tiempo de 5 pasos, % de avance, días restantes y jurados aprobados   | `GET /theses/`, `GET /theses/<id>`         |
| **Solicitar Trámite** | `estudiante/expediente.php`  | Envía la solicitud + **adjunta el PDF de la tesis** (obligatorio, máx. 20 MB) | `POST /theses/` → `POST /documents/upload` |
| _(servicio)_          | `GET /auth/me`               | Autocompleta el código universitario                                          | `auth_routes.me`                           |

**Algoritmo de la pestaña "Solicitar Trámite"** (`estudiante.js::submitRequest`):

1. Valida título, código, asesor, FUT y **PDF** (extensión/tipo y tamaño).
2. `POST /theses/` → crea la tesis en estado `REGISTRADO` vinculada al
   estudiante del JWT (no puede registrar tesis de otro).
3. Con el `id` devuelto, `POST /documents/upload` con `type=PDF_TESIS`
   (el backend verifica permiso sobre esa tesis y firma real del PDF).
4. Si el registro funciona pero la subida falla, muestra error explícito
   (no hay éxito falso).
5. Redirige a `dashboard.php`.

### 3.3 SECRETARÍA (rol `SECRETARIA`)

| Pestaña              | URL                                | Qué hace                                       | Endpoints                                                                                |
| -------------------- | ---------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Panel de Control** | `secretaria/dashboard.php`         | KPIs de expedientes, pendientes y plazos       | `GET /reports/overview`, `GET /theses/`                                                  |
| **Expedientes**      | `secretaria/expedientes.php`       | Lista y filtro de todos los expedientes        | `GET /theses/`                                                                           |
| **Asignar Jurados**  | `secretaria/asignacion-jurado.php` | Designa la terna por categoría y arranca los 15 días hábiles | `GET /users/teachers`, `GET /juries/available-teachers`, `GET /juries/committee-suggestion`, `POST /theses/<id>/assign-jury` |
| **Cargar Tesis**     | `secretaria/subir-tesis.php`       | Registro oficial + subida del **PDF**          | `GET /users/students`, `GET /theses/`, `PUT/​POST /theses/`, `POST /documents/upload`    |
| **Ver expediente**   | `secretaria/ver-expediente.php`    | Detalle con documentos, jurados y evaluaciones | `GET /theses/<id>`, `GET /documents/thesis/<id>`                                         |

**Algoritmo de "Asignar Jurados"**:

1. Los selects se agrupan por categoría: solo `PRINCIPAL` en Presidente/
   Secretario/Vocal; solo `AUXILIAR` en Asesor; solo `AUDITOR` en Auditor.
2. Botón **"Proponer terna automáticamente"** → `GET /juries/committee-suggestion`:
   entran todos los principales y se sortea 1 auxiliar + 1 auditor (ver §2.6).
   La propuesta solo rellena el formulario; Secretaría puede cambiarla.
3. Al confirmar, valida la tesis sin jurados (`409` si ya los tiene) y la
   coherencia categoría↔rol → `ThesisService.assign_juries()` crea los 5
   `Jury` + 5 `Evaluation` con vencimiento a 15 hábiles → estado
   `EN_REVISION` → notificación a cada docente → auditoría.

Si falta alguna categoría, al cargar la pantalla aparece un aviso indicando
qué falta y que debe asignarse en *Administración → Usuarios*.

**Algoritmo de "Cargar Tesis"**: carga solicitudes pendientes (cruza
`/users/students` con `/theses/`) → si ya existe expediente hace `PUT`, si no
`POST` → sube el PDF → ofrece ir a asignar jurados.

### 3.4 JURADO / DOCENTE (rol `DOCENTE`)

| Pestaña              | URL                     | Qué hace                                                | Endpoints                                                                                             |
| -------------------- | ----------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Tesis Asignadas**  | `jurado/listado.php`    | Bandeja con KPIs, semáforo y filtros                    | `GET /theses/`                                                                                        |
| **Detalle de Tesis** | `jurado/detalle.php`    | Documento en visor embebido, observaciones, revisión IA | `GET /theses/<id>`, `POST /ai/review/<id>`                                                            |
| **Evaluaciones**     | `jurado/evaluacion.php` | Dictamen: iniciar, observar, completar                  | `GET /evaluations/my/thesis/<id>`, `POST /evaluations/<id>/start`, `.../observations`, `.../complete` |
| **Aceptar/Rechazar** | (acciones en bandeja)   | Confirma la designación                                 | `POST /juries/<id>/accept`, `POST /juries/<id>/reject`                                                |

**Algoritmo de evaluación:** ver §2.5. La nota final de la tesis es
`RECHAZADO` si algún jurado rechaza; en caso contrario `APROBADO`, y solo
cuando **todos** los jurados han dictaminado.

### 3.5 ADMINISTRADOR (rol `ADMINISTRADOR`)

| Pestaña                      | URL                            | Qué hace                                              | Endpoints                                                                                                                                            |
| ---------------------------- | ------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Panel Central**            | `administrador/dashboard.php`  | KPIs globales + últimos logs                          | `GET /reports/overview`, `GET /reports/audit-logs`                                                                                                   |
| **Usuarios**                 | `administrador/usuarios.php`   | CRUD, activar/desactivar, desbloquear cuentas y **asignar categoría docente** | `GET/POST/PUT/DELETE /users/`, `POST /users/<id>/unlock`                                                                                             |
| **Catálogo Docentes**        | `administrador/jurados.php`    | Docentes con su categoría y resumen principal/auxiliar/auditor | `GET /users/teachers`                                                                                                                                |
| **Modelos y Estructuras IA** | `administrador/modelos-ia.php` | Entrena Random Forest, carga CSV, gestiona corpus NLP | `GET /ai/model/info`, `GET /ai/structures`, `POST /ai/train`, `/train/historical`, `/train/structures`, `/model/reset`, `DELETE /ai/structures/<id>` |
| **Logs de Auditoría**        | `administrador/auditoria.php`  | Trazabilidad de acciones                              | `GET /reports/audit-logs`                                                                                                                            |

### 3.6 Gestión de categorías docentes (Administrador)

- En el modal de *Usuarios*, al elegir el rol **Docente** aparece el select
  **Categoría docente**: `AUXILIAR` (por defecto), `AUDITOR` o `PRINCIPAL`.
- Al editar se precarga la categoría real consultando `/users/teachers`
  (`client-side cache`), porque `/users/` no la incluye.
- Catálogo de docentes: badge por categoría + contador
  `N principales · N auxiliares · N auditores`.
- Producción inicial: los docentes existentes quedan como `AUXILIAR`
  (ver migración `database/migrations/2026_add_teacher_category.sql`);
  el administrador debe marcar los 7 principales.

### 3.7 Páginas fuera del menú (heredadas)

Estas vistas existen pero **ningún rol las enlaza** desde el sidebar:
`dashboard/dashboard.php`, `tesis/*`, `reportes/*`, `ia/*`. Ver §5.

### 3.8 API completa por blueprint

| Blueprint    | Prefijo              | Endpoints principales                                                                           |
| ------------ | -------------------- | ----------------------------------------------------------------------------------------------- |
| auth         | `/api/auth`          | `login`, `me`, `logout`, `forgot-password`, `reset-password`                                    |
| thesis       | `/api/theses`        | `GET /`, `GET /<id>`, `POST /`, `PUT /<id>`, `POST /<id>/assign-jury`                           |
| document     | `/api/documents`     | `upload`, `file/<id>`, `contents/<id>`, `thesis/<id>`, `types`, `DELETE /<id>`                  |
| evaluation   | `/api/evaluations`   | `thesis/<id>`, `my/thesis/<id>`, `start`, `observations`, `complete`, `summary/<id>`, `overdue` |
| jury         | `/api/juries`        | `thesis/<id>`, `<id>`, `accept`, `reject`, `available-teachers`                                 |
| observation  | `/api/observations`  | `evaluation/<id>`, `thesis/<id>`, `resolve`, `DELETE`                                           |
| notification | `/api/notifications` | `GET /`, `count`, `read`, `read-all`, `DELETE`                                                  |
| report       | `/api/reports`       | `overview`, `traffic-light`, `evaluations`, `productivity`, `thesis-by-student`, `audit-logs`   |
| user         | `/api/users`         | CRUD, `students`, `teachers`, `roles`, `unlock`                                                 |
| calendar | `/api/calendar` | `holidays` (GET/POST/DELETE) |
| ai | `/api/ai` | `stats`, `predict`, `nlp/*`, `review/<id>`, `model/*`, `train*`, `structures` |

> `jury` incluye ademas `committee-suggestion` (propuesta de terna por categoria
> docente) y `available-teachers` devuelve `category`.
> `user.list_teachers` devuelve `category` y `category_label`.

---

## 4. Estructura de carpetas (estado real)

```
.
├── backend/                 API Flask
│   ├── app.py               create_app + blueprints + seguridad
│   ├── config.py            Config desde .env (sin secretos por defecto)
│   ├── extensions.py        db, migrate, ma, jwt, cors
│   ├── models/              13 modelos SQLAlchemy
│   ├── routes/              11 blueprints
│   ├── services/            lógica de negocio (9 servicios)
│   ├── utils/               acceso, validadores, decoradores, constantes
│   ├── ai/                  sklearn, pandas, nlp, tensorflow, pytorch, cv, viz
│   ├── tests/               6 módulos de prueba
│   └── uploads/documents/   archivos subidos (nombre aleatorio + hash SHA-256)
├── frontend/                PHP + JS por rol
│   ├── includes/            header (sesión/roles), sidebar, navbar, footer
│   ├── js/                  api, auth, ui, document-viewer, notifications
│   ├── administrador|secretaria|jurado|estudiante/  módulos activos
│   └── dashboard|tesis|reportes|ia/  módulos heredados sin enlace
├── database/                schema.sql, seed.sql, migrations/*.sql
├── docs/                    manual_tecnico, manual_usuario, arquitectura, evidencias
├── java-oracle/             módulo académico (Recursividad, Árbol, PL/SQL)
├── ml/                      (ver §5.1) sin contenido versionado
├── scripts/dev.ps1          arranque Tailwind + Flask
└── tailwind.config.js, package.json
```

### 4.1 Trazabilidad de la última regla de negocio aplicada

**Solo PDF en el expediente de tesis** (2026-10-21):

| Archivo                                                | Cambio                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `backend/utils/validators.py`                          | `EXTENSIONES_DOCUMENTO_PERMITIDAS = {'pdf'}` + `validate_pdf_content()` (firma `%PDF-`) |
| `backend/services/document_service.py`                 | `infer_doc_type()` → siempre `PDF_TESIS`; rechaza firmas falsas                         |
| `backend/routes/document_routes.py`                    | `/upload` admite `ESTUDIANTE` con `can_access_thesis_id` y solo `PDF_TESIS`             |
| `frontend/secretaria/subir-tesis.php`, `secretaria.js` | `accept=".pdf"`, validación y límite 20 MB                                              |
| `frontend/estudiante/expediente.php`, `estudiante.js`  | Dropzone obligatorio + subida del PDF tras crear la solicitud                           |

---

## 5. Archivos sueltos, heredados y observaciones

### 5.1 Archivos que no pertenecen al proyecto

| Archivo / carpeta                                                                        | Problema                                                                                                                                                                   | Acción sugerida                                           |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `test_real_token_leeway.py` (raíz)                                                       | Script de depuración que **lee `C:/xampp/tmp/sess_...`** y decodifica un token de una sesión concreta. Es un artefacto personal, no un test (no está en `backend/tests/`). | Eliminar o mover a `tools/` fuera de control de versiones |
| `_err.log`, `_out.log`, `_tmp_flask_out.log` (raíz)                                      | Logs temporales de Flask con fechas de sesiones pasadas.                                                                                                                   | Borrar y añadir a `.gitignore`                            |
| `ml/`                                                                                    | Carpeta creada en la Fase 1 sin contenido versionado (la IA vive en `backend/ai/`).                                                                                        | Eliminar o documentar como "vacía por diseño"             |
| `docs/arquitectura`, `docs/manual_tecnico`, `docs/manual_usuario`, `docs/evidencias_pea` | **Carpetas vacías** (este documento es el primer contenido real).                                                                                                          | Completar o retirar                                       |
| `backend/ai/data/cache/*.json`                                                           | Caché de texto extraído (`thesis_5.json`, `structure_*.json`). Es dato generado, no fuente.                                                                                | Excluir del repo (`AI_CACHE_DIR` ya es configurable)      |
| `java-oracle/`                                                                           | Módulo académico independiente (recursividad, árbol de decisión, PL/SQL Oracle). No se conecta al sistema.                                                                 | Mantener como anexo y documentarlo como tal               |

### 5.2 Módulos del frontend sin enlace (heredados)

| Páginas                                                                                   | Estado                                                                                                   | Por qué                                                                              |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `dashboard/dashboard.php` + `.js`                                                         | Funciona (consume `/reports/overview` y `/theses/`), pero usa el layout antiguo `<div class="lg:ml-64">` | Ningún rol la enlaza; cada rol tiene su propio dashboard                             |
| `tesis/listado.php`, `detalle.php`, `registrar.php`, `tesis.js`                           | Funcionales con layout antiguo (`content-wrapper`, `var(--space-*)` inexistentes)                        | Falta migración Tailwind; la Secretaría usa `expedientes.php` y `ver-expediente.php` |
| `tesis/documentos.php`                                                                    | **Plantilla vacía** (solo header/navbar/footer, 11 líneas)                                               | Candidata a eliminación                                                              |
| `ia/dashboard.php`, `analisis-tesis.php`, `predicciones.php`, `estadisticas.php`, `ia.js` | Layout antiguo sin sidebar; `admin/modelos-ia.php` enlaza a `ia/analisis-tesis.php`                      | Migrar o redirigir a `administrador/modelos-ia.php`                                  |
| `reportes/reportes.php` + `.js`                                                           | Layout antiguo; los botones "Generar PDF" no tienen handler real                                         | Migrar o eliminar                                                                    |

### 5.3 Inconsistencias detectadas

1. **`backend/app.py` concentra toda la configuración** (CORS, limiter,
   blocklist JWT, cabeceras, manejadores de error y 11 blueprints). Funciona,
   pero es un archivo con demasiadas responsabilidades para mantenerlo.
2. **Rol `JURADO`**: el sidebar y `login_process.php` lo contemplan, pero la
   semilla solo define `DOCENTE`. Si algún usuario tuviera rol `JURADO`, el
   `@role_required('DOCENTE')` de aceptar/rechazar jurado y de evaluar lo
   bloquearía. Conviene unificar a `DOCENTE`.
3. **`thesis_routes.py`** mezcla dos estilos de validación de rol
   (`role_required(ROLE_SECRETARIA)` y `request_user_is_secretaria_or_admin()`);
   funciona, pero conviene una sola fuente.
4. **`document_service.py`** mantiene `EXTENSIONES_OFIMATICAS` e
   `is_office_file()` / `is_zip_file()` ya sin uso para subidas (el visor aún
   los consulta, aunque solo habrá PDF).
5. **`models/document.py`** declara `mime_type`, pero el servicio no lo rellena
   (se calcula al vuelo con `get_mimetype`). O se guarda o se elimina la columna.
6. **`docs/`** existía vacío: la documentación estaba dispersa en `README.md` y
   `task.md`.
7. **`backend/tests`** no se pueden ejecutar en este equipo: falta
   `flask_limiter` (y `pytest` en el venv). `task.md` ya lo marca pendiente.

### 5.4 Riesgos técnicos

| Riesgo                                | Detalle                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------- |
| Blocklist JWT en memoria              | Se pierde al reiniciar; en multi-proceso requiere Redis                          |
| Rate-limit en memoria                 | Igual que arriba (`storage_uri="memory://"`)                                     |
| `proxy.php` con `set_time_limit(120)` | Una subida grande + IA puede tocar el límite                                     |
| `ai/data/cache` versionado            | Puede exponer texto de tesis en el repositorio                                   |
| Feriados 2026 fijos en el seed        | En 2027 el semáforo contará feriados como días hábiles hasta actualizar la tabla |

---

### 5.5 Registro de mejoras aplicadas

### Mejora 1 — Solo PDF en el expediente de tesis (2026-10-21)

Ver §4.1. Regla: el expediente solo acepta PDF (extensión + firma `%PDF-`,
20 MB).

### Mejora 2 — Categorías docentes y terna por regla UNHEVAL (2026-10-21)

**Regla de negocio pedida:**

> En la sección de docentes hay **7 principales**; además existen **auxiliares**
> y **auditores**. Los **principales siempre revisan**; los demás **se eligen al
> azar**.

**Diseño aplicado (sin romper lo existente):**

| Cambio | Archivo | Tipo |
| --- | --- | --- |
| Nueva columna `teachers.category` (`PRINCIPAL`/`AUXILIAR`/`AUDITOR`, default `AUXILIAR`) | `backend/models/teacher.py` | Aditivo |
| Migración con `CHECK` + índice | `database/migrations/2026_add_teacher_category.sql` | Aditivo |
| Constantes de categorías, roles `ASESOR`/`AUDITOR`, `7 principales`, `mín. 5` | `backend/utils/constants.py` | Aditivo |
| Servicio `TeacherService`: normalización, conteo y `propose_committee(seed)` | `backend/services/teacher_service.py` (nuevo) | Nuevo |
| `GET /api/juries/committee-suggestion` | `backend/routes/jury_routes.py` | Nuevo endpoint |
| Categoría expuesta en `/juries/available-teachers` y `/users/teachers` | `jury_routes.py`, `user_routes.py` | Aditivo (campos nuevos) |
| Validación categoría↔rol y exigencia de 5 roles | `thesis_routes.assign_jury` | Regla |
| Select de categoría en el alta/edición de docente | `usuarios.php`, `administrador.js` | UI |
| Catálogo con badge y contadores por categoría | `jurados.php`, `administrador.js` | UI |
| Formulario de terna con selects filtrados + botón "Proponer terna" | `asignacion-jurado.php`, `secretaria.js` | UI |
| Tipo de toast `warning` (avisos de categoría faltante) | `js/ui.js` | Aditivo |
| 8 tests de la regla + 3 tests de la API de terna | `backend/tests/test_committee.py`, `test_security.py` | Tests |

**Por qué no rompe nada:**

- La columna es **nullable con default `AUXILIAR`**: las BD existentes siguen
  funcionando y `normalize_category(None)` nunca falla.
- Los endpoints existentes **no cambian de forma**: solo agregan campos
  (`category`, `category_label`).
- El frontend del jurado y el panel de evaluación **no se tocaron**: los nuevos
  roles (`ASESOR`, `AUDITOR`) también tienen `Evaluation` propia, así que el
  dictamen se emite igual que antes (todos deben dictaminar).
- La propuesta automática **no escribe** en la base de datos.

**Impacto operativo (importante):**

1. Ejecutar la migración SQL en PostgreSQL.
2. Marcar los 7 docentes como `PRINCIPAL` (los demás como `AUXILIAR`/`AUDITOR`).
3. Mientras no exista al menos 1 auxiliar y 1 auditor, la asignación de terna
   responde `400` con un mensaje claro.
4. Con 7 principales, la terna queda de 9 miembros (7 + auxiliar + auditor) y
   los 9 deberán dictaminar.

**Ajuste fino disponible** (si se prefiere 3 principales + 1 + 1 en lugar de
los 7): modificar `THESIS_PRINCIPALS_COUNT` y `TeacherService.propose_committee`
para que tome una muestra aleatoria de principales.

---

## 6. Guía rápida de diagnóstico

| Síntoma                                           | Dónde mirar                                                  |
| ------------------------------------------------- | ------------------------------------------------------------ |
| "El servidor de autenticación no está disponible" | Flask no está corriendo en `127.0.0.1:5000`                  |
| Cambié clases y no se ven                         | Recompilar Tailwind (`npm run build`)                        |
| No puedo subir el documento                       | Solo se aceptan PDF menores a 20 MB con firma `%PDF-` válida |
| Semáforo siempre verde                            | Revisar tabla `holidays` del año en curso                    |
| "Ya tiene jurados asignados" (409) | La terna se asigna una sola vez por tesis |
| "La terna debe incluir un docente AUXILIAR..." | Faltan categorías: asignarlas en Administración → Usuarios |
| "El rol PRESIDENTE debe recaer en un docente PRINCIPAL" | El select solo muestra principales; revisar la categoría del docente |
| "La evaluación ya está finalizada"                | No se permite cambiar un dictamen `APROBADO`/`RECHAZADO`     |

---

## 7. Recomendaciones priorizadas

1. Depurar la raíz: eliminar `test_real_token_leeway.py` y los `_*.log`.
2. Actualizar `.gitignore` para `backend/ai/data/cache/` y logs.
3. Decidir el destino de `tesis/`, `reportes/`, `ia/` y `dashboard/dashboard.php`:
   migrar a Tailwind o borrarlos (hoy duplican funcionalidad).
4. Eliminar `tesis/documentos.php` (plantilla vacía).
5. Unificar el rol de jurado en `DOCENTE`.
6. Instalar `pytest` y `flask-limiter` en el venv y dejar la suite en verde.
7. Mover feriados a mantenimiento anual desde el panel, en lugar de `seed.sql`.
8. *(Hecho)* Solo PDF en documentos de tesis.
9. *(Hecho)* Categorías docentes y terna automática por regla UNHEVAL.
10. Validar en el panel que existan al menos los 7 principales antes de habilitar
    "Asignar Jurados" (hoy solo se avisa con un toast).
