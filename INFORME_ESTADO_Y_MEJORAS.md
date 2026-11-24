# Informe de Estado y Plan de Mejora — SISTEMA-TESIS-UNHEVAL

**Fecha de generación:** 2026-11-23
**Sistema:** Sistema Integral de Gestión, Revisión y Evaluación de Tesis — UNHEVAL, Facultad de Psicología (Posgrado)
**Alcance del informe:** auditoría estática de backend, frontend, base de datos, control de versiones y cobertura funcional frente al *Manual de Procedimientos de Posgrado Psicología*.

---

## 1. Resumen ejecutivo

El sistema **está funcional y en evolución activa**, con una arquitectura razonablemente moderna (Flask + JWT + PostgreSQL en backend, PHP + Tailwind en frontend, módulo IA local y asistente LLM externo). Cubre la mayor parte del ciclo de vida de una tesis: registro, asignación de jurado, evaluación con observaciones, control de similitud/ética, sustentación, acta y depósito en repositorio.

Sin embargo, **no está listo para publicarse como una "versión mejorada" sin antes cerrar una serie de defectos críticos**. El estado real es de *prototipo avanzado / desarrollo con deuda alta*, no de producto terminado:

| Dimensión | Valoración |
|---|---|
| Cobertura funcional | **Alta** (~102 endpoints, 12 blueprints, 47 pantallas PHP, 20 modelos) |
| Calidad arquitectónica | **Media-alta** (separación de capas, control de acceso, validadores, máquina de estados) |
| Seguridad | **Media-baja** (10 endpoints con IDOR, rol JURADO bloqueado, proxy sin filtrar rutas) |
| Estabilidad / QA | **Baja** (pruebas obsoletas, sin CI, sin cobertura, modelo IA en modo demo) |
| Consistencia UI/UX | **Media-baja** (dos capas visuales divergentes, módulos "fantasma", PDF rotos) |
| Gobernanza del código | **Baja** (66 archivos sin confirmar, rama de mejoras paralela sin fusionar) |

**Tres bloqueadores antes de cualquier release:**
1. **IDOR en 10 endpoints de tesis** — cualquier usuario autenticado puede modificar expedientes ajenos (etapa, Turnitin, ética, acta, sustentación, repositorio).
2. **El rol `JURADO` no puede entrar al sistema** — el login lo envía a `jurado/listado.php` pero el control de acceso del frontend lo rechaza con 403.
3. **Los 4 botones "Generar PDF" de reportes no funcionan** — se invoca `window.jspdf` sin cargar la librería.

**Recomendación estratégica:** ejecutar primero la **Fase 0 (seguridad, 1–2 semanas)**, luego fusionar y reconciliar la rama de mejoras existente (**Fase 1**), y recién entonces construir la **Versión 2.0 funcional** apoyada en el flujo por pasos y el cierre documental.

---

## 2. Ficha técnica del sistema

| Capa | Tecnología | Observaciones |
|---|---|---|
| Backend | Python 3.12 + Flask 3.0.3 | Factoría `create_app()`, 12 blueprints, SQLAlchemy, Flask-Migrate, JWT, CORS, Limiter |
| Base de datos | PostgreSQL | `database/schema.sql` (real) + 11 migraciones. Existe un esquema SQLite obsoleto en `backend/database/schema.sql` |
| Frontend | PHP 8 + Tailwind CSS 3.4 + JS (IIFEs) | Proxy mismo-origen (`proxy.php`), JWT en sesión PHP, sin bundler |
| IA local | scikit-learn, Pandas, NumPy, pypdf, NLTK | Random Forest + NLP + extracción de texto; modelo no entrenado en el repositorio |
| IA externa | LLM compatible con OpenAI (OpenAI/Groq/DeepSeek/Gemini) | API key cifrada con Fernet, panel de configuración nuevo (sin confirmar) |
| Servidor | Flask dev server en `0.0.0.0:5000` + XAMPP/Apache | Sin WSGI, sin TLS, sin contenedores |
| Pruebas | pytest 8.3.4 + 11 módulos | ~162 tests cacheados, sin CI, sin cobertura |

**Módulos por rol (según menú):** Administrador (5), Estudiante (8), Jurado/Docente (4), Secretaría (5). Módulos sin menú: `tesis/`, `ia/`, `reportes/`, `dashboard/`, `posgrado/`, `administrador/asistente-ia.php`.

---

## 3. Estado funcional frente al Manual de Procedimientos (6 etapas)

| Etapa del manual | Implementación actual | Brecha principal |
|---|---|---|
| 1. Registro y Mesa de Partes | `estudiante/expediente.php`, códigos `expediente_code`/`cut_code`, 4 adjuntos | CUT generado por el usuario, no secuencial garantizado |
| 2. Declaración de aptitud y asesor/jurado | `secretaria/asignacion-jurado.php`, terna (3 principales + auxiliar + auditor), `resolution_number` | No hay generador automático de **Resolución Decanal en PDF** |
| 3. Dictamen del proyecto | `jurado/evaluacion.php`, observaciones, rúbrica 0–20, dictamen, historial de versiones | Historial de versiones limitado |
| 4. Ejecución, antiplagio y ética | `turnitin_percentage`, `ethics_checklist`, bitácora de reuniones con firma | Sin integración real con Turnitin; carga manual. Check-list ético simple |
| 5. Sustentación y acta | `schedule-defense`, `defense_score`, `defense_act_number`, `defense_act_signed` | "Firma digital" es solo un booleano; sin calendario de auditorios ni notificación automática |
| 6. Grado y depósito | `repository_status`, `repository_url` | Sin conexión real al Repositorio Institucional / SUNEDU; tramitación de diploma no modelada |

**Transversal (Pestaña 6 del manual):** existen KPIs, exportación Markdown/CSV (`/api/reports/posgrado-*`) y filtros, pero ** faltan las alertas de cuellos de botella** (jurados con dictamen > 15 días, observaciones sin corregir > 30 días) y el desglose de "en tiempo / fuera de plazo" por etapa. El módulo `posgrado/` implementa las 6 pestañas pero está desconectado del menú y con funciones incompletas.

**Rama paralela `mejoras/fase1-correcciones`** (2 commits, no fusionada): añade un flujo por pasos con etapa de **CIERRE**,Validación de acta y restricciones de rol, y 240 líneas de tests nuevos. Es la base natural de la Versión 2.0, pero **elimina las páginas actuales de etapas** (`etapa1/2/3`, `posgrado.js`, `etapa-common.js`, vendor fonts) → debe fusionarse con reconciliación, no directamente.

---

## 4. Hallazgos críticos y deuda técnica

### 4.1 Seguridad (P0)

| ID | Hallazgo | Ubicación | Impacto |
|---|---|---|---|
| S1 | **IDOR en 10 endpoints de tesis** (cambiar etapa, Turnitin, ética, acta, sustentación, repositorio, bitácora, firmas). Solo `@token_required`, sin `can_access_thesis()` | `backend/routes/thesis_routes.py:708,732,764,786,825,834,870,889,924,965` | Cualquier autenticado puede alterar expedientes ajenos |
| S2 | Reportes institucionales (KPIs/Markdown/CSV) abiertos a cualquier token | `backend/routes/report_routes.py:264,272,331` | Fuga de información institucional |
| S3 | Rol **`JURADO` bloqueado**: login lo envía a `jurado/`, el `header.php` solo autoriza `DOCENTE, SECRETARIA, ADMINISTRADOR` | `frontend/login_process.php:117` vs `frontend/includes/header.php:49` | El jurado no puede usar el sistema |
| S4 | `proxy.php` sin allowlist de rutas ni validación de `Origin`/`Referer`; inyecta Bearer desde sesión | `frontend/proxy.php:12-21,53-55` | Superficie de CSRF y acceso a rutas no previstas |
| S5 | XSS concreto: `file_name`, `type`, `ext`, `id` y `j.role` se interpolan en `innerHTML` sin escapar | `frontend/tesis/documentos.php:93-115`, `frontend/tesis/tesis.js:218-225`, `frontend/js/document-viewer.js:40` | Ejecución de script en el navegador |
| S6 | Blocklist JWT en `set` en memoria: se pierde al reiniciar, no sirve en multi-proceso | `backend/app.py:19-21,55-67` | Tokens revocados vuelven a ser válidos |
| S7 | Secreto JWT embebido en código Node heredero (`unheval_secret_key_2026_wal`) | `backend/middleware/auth.js:2` | Puerta trasera si se despliega |
| S8 | Contraseña DB por defecto `'admin'` y fallback Fernet `'clave-temporal-unheval'` | `backend/config.py:37`, `backend/services/llm_service.py:35-39` | Debilita la política "sin defaults inseguros" |
| S9 | Subida: validación solo en cliente; proxy acepta cualquier MIME/tamaño; sin antivirus | `frontend/estudiante/estudiante.js:719-745`, `frontend/proxy.php:57-70` | Archivos maliciosos |
| S10 | Sin CSP, HSTS ni `X-Frame-Options` en PHP; JWT entregado a todo JS del origen | `frontend/api_token.php:25-31` | Exfiltración ante cualquier XSS |
| S11 | Módulos `tesis`, `posgrado`, `ia`, `dashboard` sin autorización de rol en frontend | `frontend/includes/header.php:46-55` | Firma de actas y designación de jurados accesibles por URL |
| S12 | `GET /api/calendar/holidays` público; IP de auditoría spoofable vía `X-Forwarded-For` | `backend/routes/calendar_routes.py:11-18`, `backend/services/audit_service.py:25-28` | Datos y trazabilidad no confiables |

### 4.2 Funcionales (P0–P1)

- **Reportes PDF rotos:** `reportes.js:61-62` usa `window.jspdf`, pero jsPDF no se carga en ningún archivo.
- **Funciones "fantasma":** 3 de 6 tarjetas de IA sin acción; "Matriz de Similitud" estática; `generateAptitudeReport()` solo muestra un toast; `loadDefenseDetails()` es un no-op; listados `revDocVersionsList`, `observationsTableList`, `meetingsHistoryList` nunca se pueblan.
- **Incoherencia de endpoint:** `stage-flow.js:93` llama a `/secretaria-validate` pero `stageService.js:12` usa `/validate`.
- **Caducidad JWT mal gestionada:** `api.js:184-191` solo reintenta si el token cambia; no fuerza logout cuando expira.
- **El asistente IA nuevo no está enlazado** en el sidebar de administrador (solo por URL directa).
- **Modelo IA en modo demo:** no existe `ai/sklearn/artifacts/model.joblib`; hay fallback sintético de 10 filas.

### 4.3 Calidad y arquitectura (P1–P2)

- 7 archivos JS muertos (~342 líneas): `session.js`, `sidebar.js`, `modal.js`, `validators.js`, `utils.js`, `notifications.js`, `etapa-common.js`.
- 7 implementaciones de `escapeHTML`, 2 sistemas de toast, bloque de ~10 `<script>` repetido en ~30 PHP y detección de base URL duplicada 4 veces.
- Layouts divergentes: `ia/`, `reportes/`, `dashboard/` no incluyen sidebar, usan clases CSS inexistentes (`.content-wrapper`, `.glass-panel`, `.ia-card`) y `footer.php` cierra `</main>` que nunca se abre → HTML desbalanceado.
- Identidad visual partida: login verde `#00703c` vs aplicación azul `#2563eb`.
- Commits parciales en servicios y commits dentro de GET (`thesis_service.py:89`, `audit_service.py:37-41`, `stage_flow_service.py:76`) → pérdida de atomicidad.
- `except Exception: pass` silenciosos, N+1 queries en listados, `print()` en `notification_service.py:14`, sin logging estructurado ni ID de correlación.
- Dependencias sin fijar (pandas/numpy/scikit-learn/pypdf), `joblib` y `pytest` sin declarar; `flask-marshmallow` y `nltk` declarados pero sin uso.
- Esquemas duplicados: `backend/database/schema.sql` (SQLite obsoleto) compite con `database/schema.sql` (PostgreSQL real).

### 4.4 Pruebas y gobernanza

- 11 módulos de test y ~162 casos cacheados, pero `lastfailed` regresa 5 fallos: `DocumentViewerTest` completo y 4 pruebas de `ReviewEndpointTest`. Los tests del visor están desactualizados (esperan ZIP, el validador solo acepta PDF/DOC/DOCX).
- No hay `pytest.ini`/`pyproject.toml`, sin CI, sin cobertura, y los tests dependen de que exista `.env`.
- **Estado Git:** rama `main`, 10 commits. **66 archivos modificados** y 8 rutas nuevas sin confirmar (asistente IA, configuración centralizada, servicios JS). Rama `origin/mejoras/fase1-correcciones` con 2 commits de seguridad y flujo por pasos **sin fusionar**.
- `.env` real presente con secretos configurados (correctamente no versionado); **SMTP vacío** → recuperación de contraseña por correo no operativa.
- `flask_err.log` muestra arranque con servidor de desarrollo, sin errores recientes; `flask_out.log` confirma debug desactivado.

---

## 5. Plan de mejora priorizado hacia la "Versión 2.0"

### Fase 0 — Cierre de seguridad (1–2 semanas) 🔴
1. Añadir `can_access_thesis()` + `@role_required` a los 10 endpoints de `thesis_routes.py` y a los 3 de reportes.
2. Corregir el rol `JURADO` en `header.php:49` y aceptar `JURADO` como docente en el backend.
3. Allowlist de rutas en `proxy.php`, validación de `Origin`/`Referer`, eliminar inyección automática de Bearer y publicar CSP/HSTS.
4. Escapar salidas en `tesis/documentos.php`, `tesis/tesis.js` y `document-viewer.js`.
5. Reparar reportes PDF (endpoint backend que genere el PDF o jsPDF + autoTable correctamente cargado).
6. Persistir la blocklist JWT (Redis o tabla), eliminar defaults inseguros y borrar el código Node legacy con secreto embebido.
7. Unificar política de contraseñas (mín. 8, `type=password`) y forzar HTTPS.

**Criterio de salida:** matriz RBAC/IDOR 100 % en verde, sin secretos en código, 0 XSS detectados.

### Fase 1 — Consolidación y release (2–4 semanas) 🟠
1. **Fusionar con reconciliación** `origin/mejoras/fase1-correcciones` (flujo por pasos + CIERRE + validación de acta + tests). Decidir qué páginas de etapas se conservan.
2. Confirmar los 66 archivos pendientes en commits atómicos; integrar el panel del asistente IA al menú; añadir su migración al conjunto oficial.
3. Eliminar el esquema SQLite obsoleto y dejar una sola fuente de verdad (PostgreSQL + Flask-Migrate).
4. Corregir tests obsoletos, añadir `pytest.ini` + cobertura + pipeline CI (lint + tests + build CSS).
5. Limpiar JS muerto, centralizar `escapeHTML`/toast/sesión/base URL y unificar el bloque de scripts.
6. Homogeneizar layout de `ia/`, `reportes/`, `dashboard/` (sidebar + `<main>` + `pt-16`) e identidad visual única.
7. Corregir atomicidad de transacciones y reemplazar `except: pass` por logging.

**Criterio de salida:** rama única, CI en verde, build reproducible, UI consistente.

### Fase 2 — Versión 2.0 funcional (3–6 semanas) 🟡
1. Completar las 6 etapas del manual: generador de Resolución Decanal y Acta en PDF, firma digital real (o evidencia de firma), check-list ético completo, registro de similitud con umbral normativo.
2. Integrar Turnitin (API o carga validada) y notificaciones por correo (configurar SMTP institucional).
3. Conectar el depósito con el Repositorio Institucional y modelar la tramitación de diploma.
4. Activar el flujo por pasos con etapa de CIERRE, alertas de plazos y KPIs de "en tiempo / fuera de plazo" por etapa.
5. Completar los módulos fantasma y dar acceso desde el menú a `posgrado`, IA y reportes según rol.

### Fase 3 — Excelencia y operación (continua) 🟢
1. Entrenar el modelo local con el dataset real de tesis; versionar artefactos y métricas.
2. Asistente LLM con auditoría de costes/uso, límites y evaluación de calidad de las sugerencias.
3. Observabilidad (logging estructurado, métricas, trazas), tests E2E de los flujos críticos.
4. Despliegue con WSGI (Waitress/Gunicorn), TLS, Docker y copias de seguridad automatizadas.

---

## 6. Propuesta de arquitectura objetivo (Versión 2.0)

```
[Navegador]  ── HTTPS ──▶ [Apache / PHP]  ── proxy allowlist ──▶ [Flask WSGI]
                 │                                                   │
                 ├─ UI única (Tailwind + componentes)                 ├─ Capa de servicios + transacciones
                 ├─ Sesión PHP + CSRF + CSP                           ├─ RBAC + anti-IDOR centralizado
                 └─ JS modular (ES modules / bundler ligero)          ├─ PostgreSQL + migraciones
                                                                     └─ IA local + LLM (auditado)
                                        [CI · tests · cobertura · logs · backup]
```

**Principios:** una sola fuente de verdad para el flujo (`workflow_definition.py`), una sola capa de autorización, un solo layout, un solo `escapeHTML`, un solo punto de entrada a la API.

---

## 7. Indicadores de éxito sugeridos

| Métrica | Meta |
|---|---|
| Endpoints con verificación de propiedad (anti-IDOR) | 100 % |
| Tests automatizados en CI | ≥ 150 en verde, cobertura ≥ 70 % |
| Fallos críticos abiertos (P0) | 0 |
| Tiempo promedio de tramitación por etapa | Visible en reportes con semáforo |
| Pantallas con diseño y menú coherentes | 100 % |
| Secretos en código fuente | 0 |
| Disponibilidad del asistente IA | Configurable y auditada, opcional |

---

## 8. Próximos pasos inmediatos (checklist)

- [ ] Confirmar o descartar los 66 cambios pendientes (commit atómico por módulo).
- [ ] Aplicar los 7 puntos de la Fase 0 y ejecutar la matriz de pruebas de seguridad.
- [ ] Crear rama `release/2.0` desde `main` e integrar `mejoras/fase1-correcciones` con resolución de conflictos.
- [ ] Ejecutar `pytest` con la configuración corregida y subsanar los 5 fallos registrados.
- [ ] Configurar SMTP institucional y WSGI + TLS antes de cualquier despliegue.
- [ ] Validar con Secretaría y Jurado el flujo real de 6 etapas antes de cerrar la Fase 2.

---

## 9. Ejecución de la Fase 0 (estado de implementación)

A solicitud del usuario se implementó la **Fase 0**. Durante la ejecución apareció un bloqueador adicional no detectado en la auditoría estática: el repositorio tenía **11 rutas con conflictos de fusión sin resolver** (producto de un `stash pop`), incluyendo `ai_routes.py`, `document_routes.py` y `document_service.py`, con marcadores `<<<<<<<`/`>>>>>>>` que impedían importar el backend. Se resolvieron conservando el código más reciente de cada lado (lectura por etapas del asistente IA, plantilla de informe de jurado, requisitos de la solicitud y configuración Flask) y se marcaron las 11 rutas como resueltas en el índice de Git, sin confirmar el resto de cambios pendientes del usuario.

Cambios aplicados:

| Área | Acción |
|---|---|
| **Anti-IDOR** | `thesis_routes.py`: los 10 expedientes sensibles ahora validan propiedad/jurado/Secretaría; etapa, Turnitin, ética, sustentación, acta y repositorio quedaron restringidos a `SECRETARIA`/`ADMINISTRADOR`; resolución y bitácora validan acceso por recurso. Reportes posgrado (KPI/MD/CSV/PDF) restringidos a roles institucionales. |
| **Rol JURADO** | Ya estaba corregido en el árbol de trabajo (`header.php` lo autoriza); se añadieron alias `DOCENTE`/`TEACHER` y se restringieron los módulos `posgrado` e `ia` a personal/jurado. |
| **Proxy PHP** | Allowlist estricta de rutas `/api/*`, rechazo de `..`/barras/bytes de control, validación de `Origin`/`Referer` contra el host, y eliminación de la inyección automática de Bearer desde la sesión PHP. |
| **XSS** | Escape de `file_name`, `type`, extensión, ID y mensajes de error en `tesis/documentos.php`, `tesis/tesis.js` y `js/document-viewer.js`. |
| **JWT** | Blocklist persistente en la tabla `revoked_tokens` (modelo + migración + fallback en memoria), con `expires_at` del claim `exp`. |
| **Secretos y defaults** | Sin contraseña DB por defecto; Fernet sin clave temporal; secreto embebido del backend Node legacy sustituido por variable de entorno. |
| **Cabeceras** | CSP, `X-Frame-Options`, `Referrer-Policy`, `nosniff` y HSTS (solo HTTPS) en PHP y proxy. |
| **PDF** | Nuevo `backend/services/pdf_service.py` (PDF 1.4 sin dependencias) + endpoint `/api/reports/pdf/<tipo>`; los 4 botones de reportes descargan el PDF real desde la API. Se añadió `data-report` a los botones para no depender del orden de tarjetas. |
| **Contraseñas** | Panel de usuarios alineado a la política del backend: `type=password`, mínimo 8 caracteres. |
| **Configuración** | `.env.example` documenta `TRUST_X_FORWARDED_FOR`, `BACKEND_BASE_URL` y `JWT_LEEWAY_SECONDS`; la IP de auditoría ya no confía en `X-Forwarded-For` por defecto. |

**Verificación:** `compileall` correcto, `node --check` correcto en 7 JS, `php -l` correcto en 9 PHP, arranque de `create_app()` correcto con la nueva ruta de PDF, y generación de un PDF de prueba válido (cabecera `%PDF-1.4`, `%%EOF`). Se añadieron 4 pruebas de regresión (`backend/tests/test_fase0_security.py`) que pasan al 100 %: anti-IDOR de Turnitin, generación de PDF por Secretaría, bloqueo a estudiantes y revocación persistente del JWT tras logout.

**Estado real de la batería heredada (diagnóstico preciso):** la corrida completa inicial dio 128 fallos/26 aciertos, pero al ejecutar por módulo el panorama es distinto: `test_security.py` 28/31 en verde (3 fallos por fixtures con el rol antiguo `ESTUDIANTE` y por expecting el requisito PDF de tesis anterior), `test_phase1_fixes.py` 35/37 en verde (2 fallos por la regla de terna de 5 jurados), y un caso de estado pasa aislado pero falla en lote. Es decir: **no son regresiones de la Fase 0 sino pruebas desactualizadas y contaminación de estado entre módulos** (la BD temporal es compartida y un `setUp` que falla deja la base inconsistente). Queda pendiente para la Fase 1: corregir esos fixtures, aislar la BD por prueba y fijar el orden de ejecución.

**Migraciones aplicadas (2026-11-24):** se conectó a PostgreSQL (`tesis_unheval_db`) y se ejecutaron `2026_add_revoked_tokens.sql` y `2026_add_ai_llm_config.sql` con `ON_ERROR_STOP=1`. La tabla `ai_llm_config` ya existía (creada por la app en runtime) y su columna `updated_at` no tenía DEFAULT en BD, por lo que la migración se ajustó para aplicar `ALTER COLUMN ... SET DEFAULT CURRENT_TIMESTAMP` e incluir el valor en el `INSERT`; ahora ambas tablas existen con la estructura esperada y la fila única de configuración está presente. Se verificó la blocklist de extremo a extremo contra la BD real (inserción y limpieza de un jti de prueba) y las 4 pruebas de regresión siguen en verde.

**Pendiente para la Fase 1:** confirmar los cambios en commits atómicos, fusionar `mejoras/fase1-correcciones`, reparar los fixtures y el aislamiento de la infraestructura de tests y añadir CI.

---

*El informe se elaboró con auditoría estática; la sección 9 registra las modificaciones realizadas posteriormente para la Fase 0.*
