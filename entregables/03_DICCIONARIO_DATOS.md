# Diccionario de datos — Sistema de Tesis UNHEVAL

Revisión de referencia: `e4a5f37c6d3943ce2c3b0d381e1758f24fc3e399`.

## Alcance y notación

Estructura física del instalador `04_BASE_DATOS_POSTGRESQL.sql`, derivada de los modelos actuales. No se consultaron datos ni credenciales de la instalación local. Se documentan también los defaults Python, aunque no todos existen como DEFAULT en SQL.

- PK: clave primaria. FK: clave foránea física. NULL: admite ausencia de valor.
- UNIQUE de varias columnas: solo es única su combinación, no cada campo aislado.
- `—`: no declarado; no significa que la aplicación carezca de validaciones.
- `utcnow()`: fecha/hora UTC aplicada por Python al insertar; no es un DEFAULT SQL.
- TIMESTAMP WITHOUT TIME ZONE: el campo no almacena zona; conservar la convención horaria del sistema.
- Los estados no restringidos mediante CHECK se validan en los servicios; no atribuirlos a la BD.
- Un valor de configuración no declarado como FK se identifica expresamente como lógico.

## Inventario

| Tabla | Campos | Finalidad |
|---|---:|---|
| `ai_llm_config` | 7 | Configuración del proveedor LLM; la clave se conserva cifrada. |
| `holidays` | 4 | Calendario de feriados usado al calcular días hábiles. |
| `revoked_tokens` | 3 | Identificadores de JWT revocados para impedir su reutilización. |
| `roles` | 3 | Catálogo de perfiles de autorización del sistema. |
| `system_settings` | 3 | Parámetros globales almacenados como pares clave/valor. |
| `users` | 15 | Identidad, credenciales protegidas y controles de acceso de cada usuario. |
| `audit_logs` | 7 | Registro de acciones, entidades e IP para auditoría. |
| `notifications` | 5 | Notificaciones internas y estado de lectura por usuario. |
| `students` | 5 | Perfil académico del tesista vinculado a un usuario. |
| `teachers` | 8 | Perfil docente; la categoría es referencial y no asigna cargos del jurado. |
| `theses` | 52 | Expediente central, FUT, revisión formal y datos académicos de la tesis. |
| `ai_predictions` | 6 | Resultados históricos de predicciones o análisis IA de la tesis. |
| `dictamenes` | 5 | Documento de dictamen consolidado vinculado al expediente. |
| `stage_steps` | 13 | Pasos operativos y decisiones del flujo de cada etapa. |
| `thesis_meetings` | 7 | Bitácora de reuniones y acuerdos de asesoría. |
| `thesis_members` | 5 | Integrantes adicionales de una tesis grupal; el principal está en theses.student_id. |
| `thesis_stages` | 12 | Etapas Proyecto, Borrador y Sustentación con sus estados y fechas. |
| `documents` | 9 | Metadatos y rutas de los documentos físicos asociados a tesis y etapa. |
| `stage_events` | 8 | Historial de acciones y responsables del expediente por etapa. |
| `stage_observations` | 8 | Observaciones generales del flujo de una etapa. |
| `juries` | 13 | Designación de titulares y reservas con trazabilidad de sustituciones. |
| `evaluations` | 12 | Dictamen de un jurado para una etapa específica y rúbrica de sustentación. |
| `observations` | 8 | Observaciones detalladas vinculadas a una evaluación. |

## ai_llm_config

Configuración del proveedor LLM; la clave se conserva cifrada.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (ai_llm_config_id_seq) | — | Identificador primario del registro. |
| base_url | VARCHAR(255) | No | — | — | https://api.openai.com/v1 | URL base del proveedor de IA compatible con OpenAI. |
| api_key_enc | TEXT | Sí | — | — | — | Clave API cifrada con Fernet; secreto, no publicar. |
| model_name | VARCHAR(120) | No | — | — | gpt-4o-mini | Identificador del modelo IA. |
| enabled | BOOLEAN | No | — | — | False | Habilita o deshabilita el asistente IA. |
| updated_at | TIMESTAMP WITHOUT TIME ZONE | No | — | — | utcnow() | Fecha y hora de última actualización; ORM actualiza al modificar. |
| updated_by | INTEGER | Sí | — | — | — | Identificador lógico del último responsable; sin FK declarada. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## holidays

Calendario de feriados usado al calcular días hábiles.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (holidays_id_seq) | — | Identificador primario del registro. |
| date | DATE | No | UNIQUE | — | — | Fecha calendario del feriado. |
| description | VARCHAR(100) | No | — | — | — | Descripción del registro. |
| scope | VARCHAR(20) | No | — | NACIONAL | NACIONAL | Ámbito del feriado: nacional, regional o institucional. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(date)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## revoked_tokens

Identificadores de JWT revocados para impedir su reutilización.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| jti | VARCHAR(64) | No | PK | — | — | Identificador único del JWT revocado; clave primaria. |
| revoked_at | TIMESTAMP WITHOUT TIME ZONE | No | — | — | utcnow() | Fecha y hora de revocación del JWT. |
| expires_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de expiración informativa del JWT. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## roles

Catálogo de perfiles de autorización del sistema.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (roles_id_seq) | — | Identificador primario del registro. |
| name | VARCHAR(50) | No | UNIQUE | — | — | Nombre del registro o elemento. |
| description | VARCHAR(255) | Sí | — | — | — | Descripción del registro. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(name)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## system_settings

Parámetros globales almacenados como pares clave/valor.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (system_settings_id_seq) | — | Identificador primario del registro. |
| key | VARCHAR(80) | No | UNIQUE | — | — | Clave única del parámetro de configuración. |
| value | TEXT | Sí | — | — | — | Valor textual del parámetro; interpretar según su clave. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(key)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## users

Identidad, credenciales protegidas y controles de acceso de cada usuario.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (users_id_seq) | — | Identificador primario del registro. |
| email | VARCHAR(120) | No | UNIQUE | — | — | Correo electrónico de acceso; debe ser único. |
| password_hash | VARCHAR(256) | No | — | — | — | Hash de contraseña generado por Werkzeug; nunca contraseña en texto plano. |
| first_name | VARCHAR(50) | No | — | — | — | Nombres del usuario. |
| last_name | VARCHAR(50) | No | — | — | — | Apellidos del usuario. |
| role_id | INTEGER | No | FK → roles.id | — | — | Perfil de autorización asignado al usuario. |
| is_active | BOOLEAN | Sí | — | — | True | Indica si la cuenta está habilitada. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |
| failed_attempts | INTEGER | No | — | 0 | 0 | Intentos consecutivos fallidos de acceso. |
| locked_until | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora hasta la cual se bloquea el acceso. |
| suspended_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de suspensión por política de seguridad. |
| reset_code_hash | VARCHAR(256) | Sí | — | — | — | Hash del código de recuperación; dato sensible. |
| reset_code_expires | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Caducidad del código de recuperación. |
| reset_code_attempts | INTEGER | No | — | 0 | 0 | Intentos de validación del código de recuperación. |
| reset_code_sent_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Último envío del código; controla la espera entre reenvíos. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(email)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## audit_logs

Registro de acciones, entidades e IP para auditoría.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (audit_logs_id_seq) | — | Identificador primario del registro. |
| user_id | INTEGER | Sí | FK → users.id | — | — | Usuario asociado al registro. |
| action | VARCHAR(255) | No | — | — | — | Descripción de la acción auditada. |
| entity_type | VARCHAR(50) | Sí | — | — | — | Tipo de entidad afectada. |
| entity_id | INTEGER | Sí | — | — | — | Identificador lógico de la entidad afectada; no es FK genérica. |
| ip_address | VARCHAR(50) | Sí | — | — | — | IP registrada para auditoría. |
| timestamp | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de la acción auditada. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## notifications

Notificaciones internas y estado de lectura por usuario.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (notifications_id_seq) | — | Identificador primario del registro. |
| user_id | INTEGER | No | FK → users.id | — | — | Usuario asociado al registro. |
| message | VARCHAR(255) | No | — | — | — | Texto de la notificación al usuario. |
| is_read | BOOLEAN | Sí | — | — | False | Indica si la notificación fue leída. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## students

Perfil académico del tesista vinculado a un usuario.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (students_id_seq) | — | Identificador primario del registro. |
| user_id | INTEGER | No | FK → users.id; UNIQUE | — | — | Usuario asociado al registro. |
| student_code | VARCHAR(20) | No | UNIQUE | — | — | Código académico único del tesista. |
| faculty | VARCHAR(100) | No | — | — | — | Facultad a la que pertenece el tesista. |
| school | VARCHAR(100) | No | — | — | — | Escuela o unidad académica. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(user_id)`.
- UNIQUE `sin nombre`: `(student_code)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## teachers

Perfil docente; la categoría es referencial y no asigna cargos del jurado.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (teachers_id_seq) | — | Identificador primario del registro. |
| user_id | INTEGER | No | FK → users.id; UNIQUE | — | — | Usuario asociado al registro. |
| teacher_code | VARCHAR(20) | No | UNIQUE | — | — | Código institucional único del docente. |
| department | VARCHAR(100) | No | — | — | — | Departamento académico del docente. |
| academic_degree | VARCHAR(50) | Sí | — | — | — | Grado académico declarado. |
| category | VARCHAR(20) | Sí | — | AUXILIAR | — | Categoría o clasificación del registro; ver reglas por tabla. |
| research_line | VARCHAR(150) | Sí | — | — | Psicología Clínica y de la Salud | Línea de investigación declarada. |
| max_advising_capacity | INTEGER | Sí | — | — | 5 | Capacidad máxima configurada de asesorías. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(teacher_code)`.
- UNIQUE `sin nombre`: `(user_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## theses

Expediente central, FUT, revisión formal y datos académicos de la tesis.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (theses_id_seq) | — | Identificador primario del registro. |
| title | VARCHAR(255) | No | — | — | — | Título de la tesis. |
| advisor_teacher_id | INTEGER | Sí | FK → teachers.id | — | — | Asesor vinculado por identificador; fuente de autorización. |
| advisor_name | VARCHAR(255) | Sí | — | — | — | Nombre de asesor para presentación; no concede permisos por sí solo. |
| expediente_code | VARCHAR(100) | Sí | — | — | — | Código del expediente académico. |
| letter_number | VARCHAR(100) | Sí | — | — | — | Número de carta de aceptación del proyecto. |
| fut_request | VARCHAR(255) | Sí | — | — | — | Petición formulada en el Formulario Único de Trámite. |
| fut_authority | VARCHAR(255) | Sí | — | — | — | Autoridad a la que se dirige el FUT. |
| fut_applicant_type | VARCHAR(30) | Sí | — | — | — | Tipo de solicitante del FUT. |
| fut_applicant_type_other | VARCHAR(120) | Sí | — | — | — | Detalle de otro tipo de solicitante. |
| fut_dni | VARCHAR(15) | Sí | — | — | — | Documento de identidad declarado en el FUT; dato personal. |
| fut_phone | VARCHAR(30) | Sí | — | — | — | Teléfono declarado en el FUT; dato personal. |
| fut_address | VARCHAR(255) | Sí | — | — | — | Dirección declarada en el FUT; dato personal. |
| fut_email | VARCHAR(120) | Sí | — | — | — | Correo de contacto declarado en el FUT. |
| fut_grounds | TEXT | Sí | — | — | — | Fundamentos de la solicitud del FUT. |
| fut_place_date | VARCHAR(150) | Sí | — | — | — | Lugar y fecha declarados en el FUT. |
| fut_signature_name | VARCHAR(150) | Sí | — | — | — | Nombre del firmante del FUT. |
| fut_signature_data | TEXT | Sí | — | — | — | Contenido de la firma del FUT; dato sensible. |
| fut_declaration | BOOLEAN | No | — | false | False | Aceptación de la declaración del formulario. |
| fut_signed_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de firma del FUT. |
| student_id | INTEGER | No | FK → students.id | — | — | Tesista relacionado con el registro. |
| status | VARCHAR(50) | Sí | — | — | REGISTRADO | Estado del registro; su dominio depende de la tabla y del servicio. |
| submission_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de presentación inicial del expediente. |
| approval_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de aprobación del expediente. |
| file_path | VARCHAR(255) | Sí | — | — | — | Ruta del archivo físico; no contiene sus bytes. |
| stage | INTEGER | Sí | — | — | 1 | Número de etapa académica del expediente. |
| current_stage | VARCHAR(20) | Sí | — | — | PROYECTO | Código de la etapa actual: PROYECTO, BORRADOR o SUSTENTACION. |
| stage_status | VARCHAR(20) | Sí | — | — | EN_REVISION | Estado general de la etapa actual del expediente. |
| formal_review_status | VARCHAR(20) | Sí | — | — | PENDIENTE | Estado de la revisión formal por Secretaría. |
| formal_review_note | TEXT | Sí | — | — | — | Nota u observación de la revisión formal. |
| formal_review_by | INTEGER | Sí | — | — | — | Identificador de quien registró la revisión formal. |
| formal_review_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de revisión formal. |
| cut_code | VARCHAR(50) | Sí | — | — | — | Código Único de Trámite del expediente. |
| academic_line | VARCHAR(10) | Sí | — | — | M2.1 | Subproceso académico configurado (M2.1 / M2.2). |
| program_type | VARCHAR(150) | Sí | — | — | Maestría en Psicología | Programa de posgrado del expediente. |
| research_line | VARCHAR(150) | Sí | — | — | Psicología Clínica y de la Salud | Línea de investigación declarada. |
| turnitin_percentage | FLOAT | Sí | — | — | — | Porcentaje de similitud declarado o registrado. |
| turnitin_status | VARCHAR(50) | Sí | — | — | PENDIENTE | Estado de validación del control de similitud. |
| turnitin_file_path | VARCHAR(255) | Sí | — | — | — | Ruta del reporte físico de similitud. |
| ethics_approved | BOOLEAN | Sí | — | — | False | Indica conformidad de la revisión ética. |
| ethics_checklist | TEXT | Sí | — | — | — | Contenido del checklist ético almacenado como texto. |
| resolution_number | VARCHAR(100) | Sí | — | — | — | Número de resolución académica. |
| resolution_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de resolución. |
| defense_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora programada de sustentación. |
| defense_modality | VARCHAR(50) | Sí | — | — | PRESENCIAL | Modalidad de sustentación. |
| defense_location | VARCHAR(255) | Sí | — | — | — | Lugar o referencia de acceso a la sustentación. |
| defense_result | VARCHAR(50) | Sí | — | — | — | Resultado final de sustentación. |
| defense_score | FLOAT | Sí | — | — | — | Calificación de sustentación. |
| defense_act_number | VARCHAR(100) | Sí | — | — | — | Número del acta de sustentación. |
| defense_act_signed | BOOLEAN | Sí | — | — | False | Indica si se registró acta firmada. |
| repository_status | VARCHAR(50) | Sí | — | — | PENDIENTE | Estado de publicación o depósito en repositorio. |
| repository_url | VARCHAR(255) | Sí | — | — | — | Dirección de publicación institucional. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## ai_predictions

Resultados históricos de predicciones o análisis IA de la tesis.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (ai_predictions_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id | — | — | Expediente de tesis al que pertenece el registro. |
| model_name | VARCHAR(100) | No | — | — | — | Identificador del modelo IA. |
| prediction_result | TEXT | No | — | — | — | Resultado del análisis serializado como texto. |
| confidence_score | FLOAT | Sí | — | — | — | Valor de confianza del resultado, si corresponde. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## dictamenes

Documento de dictamen consolidado vinculado al expediente.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (dictamenes_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id; UNIQUE | — | — | Expediente de tesis al que pertenece el registro. |
| document_path | VARCHAR(255) | No | — | — | — | Ruta del documento de dictamen. |
| issued_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de emisión. |
| result | VARCHAR(50) | No | — | — | — | Resultado consignado en el dictamen. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(thesis_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## stage_steps

Pasos operativos y decisiones del flujo de cada etapa.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (stage_steps_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id; ON DELETE CASCADE | — | — | Expediente de tesis al que pertenece el registro. |
| stage_code | VARCHAR(30) | No | — | — | — | Código de la etapa a la que pertenece el paso. |
| step_code | VARCHAR(40) | No | — | — | — | Código del paso en la definición de workflow. |
| order_index | INTEGER | No | — | — | — | Orden del paso o etapa en el flujo. |
| status | VARCHAR(20) | No | — | — | pendiente | Estado del registro; su dominio depende de la tabla y del servicio. |
| cycles | INTEGER | No | — | — | 0 | Cantidad de ciclos de observaciones del paso. |
| decision | VARCHAR(20) | Sí | — | — | — | Decisión registrada para el paso. |
| reference | VARCHAR(100) | Sí | — | — | — | Número de resolución o acta indicado por el responsable. |
| note | TEXT | Sí | — | — | — | Nota adicional del paso. |
| completed_by_user_id | INTEGER | Sí | FK → users.id | — | — | Usuario que completó el paso. |
| completed_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de conclusión. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- CHECK `ck_stage_steps_status`: `status IN ('pendiente','en_proceso','completado','observado')`.
- UNIQUE `uq_stage_steps_thesis_step`: `(thesis_id, stage_code, step_code)`.
- Índice: `CREATE INDEX ix_stage_steps_thesis_id ON stage_steps (thesis_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## thesis_meetings

Bitácora de reuniones y acuerdos de asesoría.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (thesis_meetings_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id; ON DELETE CASCADE | — | — | Expediente de tesis al que pertenece el registro. |
| meeting_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de la reunión. |
| agreement | TEXT | No | — | — | — | Acuerdo o compromiso registrado en reunión. |
| advisor_signed | BOOLEAN | Sí | — | — | False | Indica conformidad/firma del asesor. |
| student_signed | BOOLEAN | Sí | — | — | False | Indica conformidad/firma del tesista. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## thesis_members

Integrantes adicionales de una tesis grupal; el principal está en theses.student_id.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (thesis_members_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id | — | — | Expediente de tesis al que pertenece el registro. |
| student_id | INTEGER | No | FK → students.id | — | — | Tesista relacionado con el registro. |
| position | INTEGER | No | — | — | 2 | Posición del integrante adicional en la tesis grupal. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- UNIQUE `uq_thesis_member`: `(thesis_id, student_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## thesis_stages

Etapas Proyecto, Borrador y Sustentación con sus estados y fechas.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (thesis_stages_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id; ON DELETE CASCADE | — | — | Expediente de tesis al que pertenece el registro. |
| code | VARCHAR(30) | No | — | — | — | Código de etapa: PROYECTO, BORRADOR o SUSTENTACION. |
| name | VARCHAR(100) | No | — | — | — | Nombre del registro o elemento. |
| order_index | INTEGER | No | — | — | — | Orden del paso o etapa en el flujo. |
| status | VARCHAR(20) | Sí | — | — | pendiente | Estado del registro; su dominio depende de la tabla y del servicio. |
| submitted_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de envío a trámite/revisión. |
| completed_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de conclusión. |
| subsanacion_due_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Vencimiento de subsanación de observaciones. |
| validated_by_user_id | INTEGER | Sí | FK → users.id | — | — | Usuario que validó la etapa. |
| validated_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de validación. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- UNIQUE `sin nombre`: `(thesis_id, code)`.
- UNIQUE `sin nombre`: `(thesis_id, order_index)`.
- Índice: `CREATE INDEX ix_thesis_stages_thesis_id ON thesis_stages (thesis_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## documents

Metadatos y rutas de los documentos físicos asociados a tesis y etapa.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (documents_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id | — | — | Expediente de tesis al que pertenece el registro. |
| name | VARCHAR(255) | No | — | — | — | Nombre del registro o elemento. |
| type | VARCHAR(50) | Sí | — | — | — | Tipo documental utilizado para clasificar el archivo. |
| file_path | VARCHAR(255) | No | — | — | — | Ruta del archivo físico; no contiene sus bytes. |
| thesis_stage_id | INTEGER | Sí | FK → thesis_stages.id; ON DELETE SET NULL | — | — | Etapa del documento o evento; NULL puede representar un registro sin etapa. |
| file_hash | VARCHAR(64) | Sí | — | — | — | Huella SHA-256 para integridad del documento. |
| mime_type | VARCHAR(120) | Sí | — | — | — | Tipo MIME del archivo. |
| uploaded_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de carga. |

### Restricciones e índices

- Índice: `CREATE INDEX ix_documents_thesis_stage_id ON documents (thesis_stage_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## stage_events

Historial de acciones y responsables del expediente por etapa.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (stage_events_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id; ON DELETE CASCADE | — | — | Expediente de tesis al que pertenece el registro. |
| thesis_stage_id | INTEGER | Sí | FK → thesis_stages.id; ON DELETE SET NULL | — | — | Etapa del documento o evento; NULL puede representar un registro sin etapa. |
| actor_user_id | INTEGER | Sí | FK → users.id | — | — | Usuario que ejecutó la acción. |
| actor_role | VARCHAR(20) | Sí | — | — | — | Rol con el que se ejecutó la acción. |
| event_type | VARCHAR(50) | No | — | — | — | Código del evento del flujo. |
| description | TEXT | No | — | — | — | Descripción del registro. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- Índice: `CREATE INDEX ix_stage_events_thesis_id ON stage_events (thesis_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## stage_observations

Observaciones generales del flujo de una etapa.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (stage_observations_id_seq) | — | Identificador primario del registro. |
| thesis_stage_id | INTEGER | No | FK → thesis_stages.id; ON DELETE CASCADE | — | — | Etapa del documento o evento; NULL puede representar un registro sin etapa. |
| author_user_id | INTEGER | No | FK → users.id | — | — | Usuario autor de la observación. |
| author_role | VARCHAR(20) | No | — | — | — | Rol con el que se registró la observación. |
| category | VARCHAR(30) | Sí | — | — | general | Categoría o clasificación del registro; ver reglas por tabla. |
| content | TEXT | No | — | — | — | Texto de la observación de etapa. |
| status | VARCHAR(20) | Sí | — | — | activa | Estado del registro; su dominio depende de la tabla y del servicio. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |

### Restricciones e índices

- Índice: `CREATE INDEX ix_stage_observations_thesis_stage_id ON stage_observations (thesis_stage_id)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## juries

Designación de titulares y reservas con trazabilidad de sustituciones.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (juries_id_seq) | — | Identificador primario del registro. |
| thesis_id | INTEGER | No | FK → theses.id | — | — | Expediente de tesis al que pertenece el registro. |
| teacher_id | INTEGER | No | FK → teachers.id | — | — | Docente designado para el expediente. |
| role | VARCHAR(50) | No | — | — | — | Cargo designado: PRESIDENTE, SECRETARIO, VOCAL o ACCESITARIO. |
| assigned_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de designación. |
| status | VARCHAR(50) | Sí | — | — | ASIGNADO | Estado del registro; su dominio depende de la tabla y del servicio. |
| acceptance_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de aceptación del cargo. |
| acceptance_document_id | INTEGER | Sí | FK → documents.id; ON DELETE SET NULL | — | — | Documento de aceptación vinculado al cargo. |
| reserve_slot | SMALLINT | Sí | — | — | — | Posición del accesitario: 1 o 2; NULL para titulares. |
| replaces_jury_id | INTEGER | Sí | FK → juries.id; ON DELETE SET NULL | — | — | Designación del titular reemplazado. |
| substituted_role | VARCHAR(50) | Sí | — | — | — | Cargo titular asumido por el accesitario activado. |
| activated_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de activación formal del accesitario. |
| activation_reason | TEXT | Sí | — | — | — | Motivo obligatorio para la activación formal. |

### Restricciones e índices

- CHECK `ck_juries_reserve_slot`: `reserve_slot IS NULL OR reserve_slot IN (1, 2)`.
- Índice: `CREATE UNIQUE INDEX uq_juries_thesis_reserve_slot ON juries (thesis_id, reserve_slot) WHERE UPPER(role) = 'ACCESITARIO' AND reserve_slot IS NOT NULL`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## evaluations

Dictamen de un jurado para una etapa específica y rúbrica de sustentación.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (evaluations_id_seq) | — | Identificador primario del registro. |
| jury_id | INTEGER | No | FK → juries.id | — | — | Designación de jurado responsable del dictamen. |
| eval_stage | VARCHAR(20) | No | — | — | PROYECTO | Etapa evaluada; evita mezclar dictámenes de Proyecto, Borrador y Sustentación. |
| status | VARCHAR(50) | Sí | — | — | PENDIENTE | Estado del registro; su dominio depende de la tabla y del servicio. |
| start_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de inicio de evaluación. |
| due_date | TIMESTAMP WITHOUT TIME ZONE | No | — | — | — | Fecha y hora límite de evaluación; obligatoria. |
| completed_date | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | — | Fecha y hora de cierre del dictamen. |
| rubric_dominio | INTEGER | Sí | — | — | — | Puntuación de dominio en la rúbrica de sustentación. |
| rubric_metodologia | INTEGER | Sí | — | — | — | Puntuación de metodología en la rúbrica. |
| rubric_defensa | INTEGER | Sí | — | — | — | Puntuación de defensa en la rúbrica. |
| rubric_total | FLOAT | Sí | — | — | — | Total de la rúbrica calculado por el servicio. |
| comments | TEXT | Sí | — | — | — | Comentarios generales del evaluador. |

### Restricciones e índices

- UNIQUE `uq_evaluation_jury_stage`: `(jury_id, eval_stage)`.
- Las claves primarias y foráneas se detallan en la tabla anterior.

## observations

Observaciones detalladas vinculadas a una evaluación.

| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |
|---|---|---|---|---|---|---|
| id | INTEGER | No | PK | Secuencia SERIAL (observations_id_seq) | — | Identificador primario del registro. |
| evaluation_id | INTEGER | No | FK → evaluations.id | — | — | Evaluación a la que pertenece la observación. |
| description | TEXT | No | — | — | — | Descripción del registro. |
| page_number | INTEGER | Sí | — | — | — | Página a la que se refiere la observación. |
| line_number | INTEGER | Sí | — | — | — | Línea a la que se refiere la observación. |
| eval_stage | VARCHAR(20) | Sí | — | — | — | Etapa evaluada; evita mezclar dictámenes de Proyecto, Borrador y Sustentación. |
| created_at | TIMESTAMP WITHOUT TIME ZONE | Sí | — | — | utcnow() | Fecha y hora de creación. |
| status | VARCHAR(50) | Sí | — | — | ACTIVA | Estado del registro; su dominio depende de la tabla y del servicio. |

### Restricciones e índices

- Las claves primarias y foráneas se detallan en la tabla anterior.

## Reglas funcionales que complementan la estructura

- Etapas: PROYECTO, BORRADOR y SUSTENTACION. Cada dictamen pertenece a una etapa.
- `evaluations`: la combinación `(jury_id, eval_stage)` es única.
- `juries`: tres titulares y dos reservas distintas se validan en los servicios; el índice parcial impide repetir un slot de ACCESITARIO por tesis.
- Reserva no equivale a evaluador activo: la activación exige sustitución, cargo, fecha y motivo.
- Los cargos heredados AUXILIAR/AUDITOR no son evaluadores operativos. No confundirlos con categorías docentes informativas.
- `documents.thesis_stage_id` permite separar archivos por etapa. NULL no autoriza a inferir una etapa.
- Borrador muestra 18 meses como información visual; no existe una columna de vencimiento automático de 18 meses.
- El plazo de revisión/subsanación de 15 días hábiles se calcula en servicios con el calendario de feriados.
- Las rutas de archivos no contienen los documentos: se respalda también backend/uploads.
- Tratar DNI, contacto, firmas, hashes, IP y credenciales cifradas según políticas de protección de datos.

**Total: 23 tablas y 218 campos.**
