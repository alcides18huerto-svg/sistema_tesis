# Informe del módulo TESISTA — Sistema Integral de Tesis UNHEVAL

**Fecha:** 25 de noviembre de 2026
**Alcance:** datos, endpoints, estados y reglas del portal del estudiante (tesista).
**Estado:** documentado sobre el código vigente del repositorio.

---

## 1. Resumen

El módulo del Tesista permite al estudiante gestionar su expediente en **tres etapas secuenciales**:

1. **Proyecto de Tesis**
2. **Borrador de Tesis**
3. **Sustentación y cierre**

El estudiante **sube documentos, levanta observaciones y solicita sustentación**. No evalúa, no dictamina y no modifica lo que hace Secretaría o el jurado.

---

## 2. Navegación (4 entradas)

Definida en `frontend/includes/sidebar.php`:

| # | Opción | Archivo |
|---|---|---|
| 1 | Mi expediente | `tesista/dashboard.php` |
| 2 | 1. Proyecto | `tesista/etapa1-proyecto.php` |
| 3 | 2. Borrador | `tesista/etapa2-borrador.php` |
| 4 | 3. Sustentación | `tesista/etapa3-sustentacion.php` |
| 5 | Mensajes | `tesista/mensajes.php` |

> Decisión ADR-001: el sidebar es el único menú global. Se retiraron las barras "ruta" y los scripts que reordenaban el DOM. Ver `docs/ARQUITECTURA-NAVEGACION.md`.

El acceso está restringido por rol en `frontend/includes/header.php` (`'tesista' => ['TESISTA']`).

---

## 3. Modelo de datos

### 3.1 Tablas principales

| Tabla / Modelo | Campos clave | Uso en el Tesista |
|---|---|---|
| `users` | `id, email, first_name, last_name, role_id, is_active` | Identidad del estudiante; JWT. |
| `roles` | `id, name` | `TESISTA` (alias heredado: `ESTUDIANTE`). |
| `students` | `id, user_id, student_code, faculty, school` | Perfil académico del tesista. |
| `theses` | `id, student_id, title, expediente_code, cut_code, status, stage, current_stage, stage_status, formal_review_status, advisor_teacher_id, defense_date, defense_score, repository_status` | Expediente; su `current_stage` es la etapa activa real. |
| `thesis_stages` | `id, thesis_id, code, name, order_index, status, submitted_at, completed_at, validated_at, subsanacion_due_date` | Una fila por etapa (PROYECTO/BORRADOR/SUSTENTACION). |
| `documents` | `id, thesis_id, thesis_stage_id, name, type, file_path, file_hash, uploaded_at` | Archivos del expediente, vinculados a la etapa. |
| `stage_observations` | `id, thesis_stage_id, author_user_id, author_role, content, status, created_at` | Observaciones del jurado/asesor por etapa. |
| `stage_events` | `id, thesis_id, thesis_stage_id, actor_role, event_type, description, created_at` | Trazabilidad (historial de movimientos). |
| `evaluations` | `id, jury_id, eval_stage, status, due_date, comments, rubric_*` | Dictámenes individuales del jurado por etapa. |
| `juries` | `id, thesis_id, teacher_id, role, status` | Terna asignada una sola vez al expediente. |
| `notifications` | `id, user_id, message, is_read, created_at` | Avisos automáticos. |
| `messages` | `id, thesis_id, sender_id, recipient_id, recipient_role, content, attachment_name, is_read, created_at` | Mensajería con Secretaría. |
| `thesis_members` | `thesis_id, student_id` | Segundo tesista (máximo 2). |

**Relación clave:** `theses.id → thesis_stages.thesis_id → documents.thesis_stage_id`.
Un documento solo cuenta para el checklist si su `type` coincide con un requisito de esa etapa.

### 3.2 Catálogo de documentos por etapa

Definido en `backend/models/thesis_stage.py` (`STAGE_REQUIRED_DOCS`) y espejado en `frontend/js/stage-documents.js`.

| Etapa | Documentos obligatorios | Opcionales / condicionales |
|---|---|---|
| **Proyecto** | Solicitud dirigida al Decano/Director, carta de aceptación del asesor, comprobante de pago, conformidad del asesor, proyecto (PDF/Word) | Proyecto corregido y matriz de levantamiento (tras observación) |
| **Borrador** | Conformidad del asesor, borrador completo, reporte de similitud (Turnitin), constancia de similitud, constancia de instrumentos/rerecolección, solicitud de revisión | Borrador corregido y matriz de levantamiento (tras observación) |
| **Sustentación** | Tesis definitiva, solicitud de fecha y hora, recibo de pago, constancia de no adeudo | Certificado de idiomas/ofimática, diapositivas, acta |

Formatos: PDF/DOC/DOCX, máximo **20 MB**. Validación doble: extensión + MIME en cliente (`validateFile`) y contenido real (firma `%PDF`, ZIP OpenXML, OLE2) en `backend/utils/validators.py`.

---

## 4. Endpoints que consume el Tesista

| Endpoint | Definición | Uso |
|---|---|---|
| `GET /api/stages/my/flow` | `stage_routes.py` | Flujo de las 3 etapas, etapa actual, progreso y eventos. |
| `GET /api/theses/` | `thesis_routes.py` | Listado del expediente propio. |
| `GET /api/theses/{id}` | `thesis_routes.py` | Detalle del expediente (documentos, jurados, defensa). |
| `GET /api/theses/{id}/resolution` | `thesis_routes.py` | Resolución de aprobación del proyecto. |
| `GET /api/theses/teachers-matrix` | `thesis_routes.py` | Docentes para elegir asesor. |
| `POST /api/documents/upload` | `document_routes.py` | Subida de archivos. |
| `POST /api/stages/thesis/{id}/stages/{sid}/documents` | `stage_routes.py` | Subida vinculada a la etapa (valida `type`). |
| `POST /api/stages/thesis/{id}/stages/{sid}/submit` | `stage_routes.py` | Enviar etapa a revisión. |
| `GET /api/documents/file/{id}` | `document_routes.py` | Ver/descargar archivos. |
| `GET /api/juries/thesis/{id}` | `jury_routes.py` | Terna asignada. |
| `GET /api/evaluations/my/thesis/{id}` | `evaluation_routes.py` | Estado del dictamen del jurado. |
| `GET/POST /api/messages/` | `message_routes.py` | Mensajería con Secretaría. |
| `GET /api/notifications/` | `notification_routes.py` | Avisos. |

Todas las peticiones pasan por `frontend/proxy.php` con JWT (cliente `js/api.js`).

---

## 5. Estados y transiciones

### 5.1 Estados de etapa (`thesis_stages.status`)

| Estado | Significado | Responsable |
|---|---|---|
| `pendiente` | Etapa no iniciada | — |
| `en_proceso` | Tesista cargando documentos | Tesista |
| `en_revision` | Bajo revisión formal / evaluación | Secretaría / Jurado |
| `observado` | Con observaciones, requiere subsanación | Tesista |
| `completado` | Aprobada, habilita la siguiente | Secretaría |

### 5.2 Barra normativa mostrada en la UI

`Registro → Revisión → Subsanación → Aprobado` (componente `seguimiento-etapas.js`), con el estado actual resaltado.

### 5.3 Regla de oro

**No se puede avanzar de etapa sin la aprobación previa.** El backend lo valida en `StageFlowService.submit()` y `secretaria_validate()`: checklist completo, etapa anterior `completado` y conformidad de los **3 jurados principales**. Ocultar una pestaña con CSS/JS nunca es la validación.

---

## 6. Reglas de negocio implementadas

1. **Secuencialidad**: salto solo a `etapa + 1`; sin aprobación no hay siguiente etapa.
2. **Anti-IDOR**: el tesista solo ve su tesis (`can_access_thesis` compara `student_id` por ID).
3. **Versiones**: observar una etapa exige versión corregida + matriz de levantamiento; no se sobrescribe el archivo original.
4. **Plazos**: 15 días hábiles por etapa (excluye sábados, domingos y feriados) con semáforo verde/ámbar/rojo.
5. **Dos tesistas como máximo**: `POST /api/theses/` acepta un único `coauthor_student_code`, rechaza coautor inexistente, igual al titular y auto-registro.
6. **Dictamen Observado**: permite vuelve al tesista sin exigir PDF firmado; Aprobado/Rechazado sí lo exige.
7. **Sustentación**: promedio mínimo aprobatorio **14/20** (`DEFENSE_MIN_SCORE`); fuera de rango o incoherente se rechaza con HTTP 400.
8. **Auditoría**: cada operación registra usuario, fecha y hora (`AuditService`, `stage_events`).

---

## 7. Estructura visual de una etapa

Orden secuencial **declarado en el HTML** (sin reordenación en runtime):

1. Cabecera (stepper de 3 etapas + estado + semáforo)
2. Aviso de continuidad compacto (si aplica)
3. Pestañas numeradas: **1 Requisitos · 2 Seguimiento · 3 Observaciones (Jurado en Etapa 3) · 4 Resultado**
   - *Requisitos*: panel de carga, datos, checklist y documentos presentados
   - *Seguimiento*: un solo panel con hitos y línea de tiempo
   - *Observaciones / Jurado*: observaciones y carga de la versión corregida / terna asignada
   - *Resultado*: resolución, dictamen o programación y acta
4. Los mensajes ya no se incrustan en la etapa: están en `Mensajes` y en la campana global.

Componentes JS vigentes: `etapa-tabs.js`, `seguimiento-etapas.js`, `expediente-ui.js`, `stage-documents.js`, `stage-flow.js`, `checklist.js`, `ui.js`, `api.js`.

---

## 8. Datos de prueba vigentes

Tras la limpieza controlada de la BD quedó un escenario único:

- **Tesista:** `tesista5@unheval.edu.pe` — tesis 19 con las 3 etapas `completado`.
- **Jurado:** `jurado.demo@unheval.edu.pe` — terna de 5 miembros.
- **Secretaría:** `secretaria.demo@unheval.edu.pe`.
- **Admin:** `admin@unheval.edu.pe`.
- **Contraseña de todos:** `12345678`.
- Respaldo de la BD antes de la limpieza: `C:\Users\Computador\AppData\Local\Temp\opencode\db_backup_antes_limpieza.json`.

> Nota: el servidor Flask debe estar reiniciado para usar los últimos endpoints (`/api/messages`, resúmenes de etapas y regla de nota ≥ 14).

---

## 9. Verificación

- `node --check` y `php -l` sin errores en los archivos del módulo.
- Endpoints `/api/stages/my/flow`, `/api/theses/`, `/api/messages/`, `/api/documents/thesis/19` responden **200** con token válido.
- Las 3 etapas cargan con una sola barra de pestañas, una sola guía y un solo panel de seguimiento.
