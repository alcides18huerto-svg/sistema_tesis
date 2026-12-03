-- SISTEMA DE TESIS UNHEVAL — instalación nueva PostgreSQL
-- Revisión de referencia: e4a5f37c6d3943ce2c3b0d381e1758f24fc3e399
-- Derivado de backend/models y restricciones de reservas de migraciones.
-- No es un dump de datos ni un actualizador para bases existentes.
-- Ejecutar en una base VACÍA con psql -v ON_ERROR_STOP=1 -f este_archivo.sql
-- Los defaults Python/ORM no se convierten en defaults SQL.
-- No se crean cuentas ni contraseñas predeterminadas.
BEGIN;
SET LOCAL client_encoding = 'UTF8';
SET LOCAL search_path = public;

-- ai_llm_config: Configuración del proveedor LLM; la clave se conserva cifrada.
CREATE TABLE ai_llm_config (
	id SERIAL NOT NULL,
	base_url VARCHAR(255) NOT NULL,
	api_key_enc TEXT,
	model_name VARCHAR(120) NOT NULL,
	enabled BOOLEAN NOT NULL,
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	updated_by INTEGER,
	PRIMARY KEY (id)
);

-- holidays: Calendario de feriados usado al calcular días hábiles.
CREATE TABLE holidays (
	id SERIAL NOT NULL,
	date DATE NOT NULL,
	description VARCHAR(100) NOT NULL,
	scope VARCHAR(20) DEFAULT 'NACIONAL' NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (date)
);

-- revoked_tokens: Identificadores de JWT revocados para impedir su reutilización.
CREATE TABLE revoked_tokens (
	jti VARCHAR(64) NOT NULL,
	revoked_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	expires_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (jti)
);

-- roles: Catálogo de perfiles de autorización del sistema.
CREATE TABLE roles (
	id SERIAL NOT NULL,
	name VARCHAR(50) NOT NULL,
	description VARCHAR(255),
	PRIMARY KEY (id),
	UNIQUE (name)
);

-- system_settings: Parámetros globales almacenados como pares clave/valor.
CREATE TABLE system_settings (
	id SERIAL NOT NULL,
	key VARCHAR(80) NOT NULL,
	value TEXT,
	PRIMARY KEY (id),
	UNIQUE (key)
);

-- users: Identidad, credenciales protegidas y controles de acceso de cada usuario.
CREATE TABLE users (
	id SERIAL NOT NULL,
	email VARCHAR(120) NOT NULL,
	password_hash VARCHAR(256) NOT NULL,
	first_name VARCHAR(50) NOT NULL,
	last_name VARCHAR(50) NOT NULL,
	role_id INTEGER NOT NULL,
	is_active BOOLEAN,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	failed_attempts INTEGER DEFAULT '0' NOT NULL,
	locked_until TIMESTAMP WITHOUT TIME ZONE,
	suspended_at TIMESTAMP WITHOUT TIME ZONE,
	reset_code_hash VARCHAR(256),
	reset_code_expires TIMESTAMP WITHOUT TIME ZONE,
	reset_code_attempts INTEGER DEFAULT '0' NOT NULL,
	reset_code_sent_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	UNIQUE (email),
	FOREIGN KEY(role_id) REFERENCES roles (id)
);

-- audit_logs: Registro de acciones, entidades e IP para auditoría.
CREATE TABLE audit_logs (
	id SERIAL NOT NULL,
	user_id INTEGER,
	action VARCHAR(255) NOT NULL,
	entity_type VARCHAR(50),
	entity_id INTEGER,
	ip_address VARCHAR(50),
	timestamp TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);

-- notifications: Notificaciones internas y estado de lectura por usuario.
CREATE TABLE notifications (
	id SERIAL NOT NULL,
	user_id INTEGER NOT NULL,
	message VARCHAR(255) NOT NULL,
	is_read BOOLEAN,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);

-- students: Perfil académico del tesista vinculado a un usuario.
CREATE TABLE students (
	id SERIAL NOT NULL,
	user_id INTEGER NOT NULL,
	student_code VARCHAR(20) NOT NULL,
	faculty VARCHAR(100) NOT NULL,
	school VARCHAR(100) NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (user_id),
	UNIQUE (student_code),
	FOREIGN KEY(user_id) REFERENCES users (id)
);

-- teachers: Perfil docente; la categoría es referencial y no asigna cargos del jurado.
CREATE TABLE teachers (
	id SERIAL NOT NULL,
	user_id INTEGER NOT NULL,
	teacher_code VARCHAR(20) NOT NULL,
	department VARCHAR(100) NOT NULL,
	academic_degree VARCHAR(50),
	category VARCHAR(20) DEFAULT 'AUXILIAR',
	research_line VARCHAR(150),
	max_advising_capacity INTEGER,
	PRIMARY KEY (id),
	UNIQUE (user_id),
	UNIQUE (teacher_code),
	FOREIGN KEY(user_id) REFERENCES users (id)
);

-- theses: Expediente central, FUT, revisión formal y datos académicos de la tesis.
CREATE TABLE theses (
	id SERIAL NOT NULL,
	title VARCHAR(255) NOT NULL,
	advisor_teacher_id INTEGER,
	advisor_name VARCHAR(255),
	expediente_code VARCHAR(100),
	letter_number VARCHAR(100),
	fut_request VARCHAR(255),
	fut_authority VARCHAR(255),
	fut_applicant_type VARCHAR(30),
	fut_applicant_type_other VARCHAR(120),
	fut_dni VARCHAR(15),
	fut_phone VARCHAR(30),
	fut_address VARCHAR(255),
	fut_email VARCHAR(120),
	fut_grounds TEXT,
	fut_place_date VARCHAR(150),
	fut_signature_name VARCHAR(150),
	fut_signature_data TEXT,
	fut_declaration BOOLEAN DEFAULT 'false' NOT NULL,
	fut_signed_at TIMESTAMP WITHOUT TIME ZONE,
	student_id INTEGER NOT NULL,
	status VARCHAR(50),
	submission_date TIMESTAMP WITHOUT TIME ZONE,
	approval_date TIMESTAMP WITHOUT TIME ZONE,
	file_path VARCHAR(255),
	stage INTEGER,
	current_stage VARCHAR(20),
	stage_status VARCHAR(20),
	formal_review_status VARCHAR(20),
	formal_review_note TEXT,
	formal_review_by INTEGER,
	formal_review_at TIMESTAMP WITHOUT TIME ZONE,
	cut_code VARCHAR(50),
	academic_line VARCHAR(10),
	program_type VARCHAR(150),
	research_line VARCHAR(150),
	turnitin_percentage FLOAT,
	turnitin_status VARCHAR(50),
	turnitin_file_path VARCHAR(255),
	ethics_approved BOOLEAN,
	ethics_checklist TEXT,
	resolution_number VARCHAR(100),
	resolution_date TIMESTAMP WITHOUT TIME ZONE,
	defense_date TIMESTAMP WITHOUT TIME ZONE,
	defense_modality VARCHAR(50),
	defense_location VARCHAR(255),
	defense_result VARCHAR(50),
	defense_score FLOAT,
	defense_act_number VARCHAR(100),
	defense_act_signed BOOLEAN,
	repository_status VARCHAR(50),
	repository_url VARCHAR(255),
	PRIMARY KEY (id),
	FOREIGN KEY(advisor_teacher_id) REFERENCES teachers (id),
	FOREIGN KEY(student_id) REFERENCES students (id)
);

-- ai_predictions: Resultados históricos de predicciones o análisis IA de la tesis.
CREATE TABLE ai_predictions (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	model_name VARCHAR(100) NOT NULL,
	prediction_result TEXT NOT NULL,
	confidence_score FLOAT,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id)
);

-- dictamenes: Documento de dictamen consolidado vinculado al expediente.
CREATE TABLE dictamenes (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	document_path VARCHAR(255) NOT NULL,
	issued_date TIMESTAMP WITHOUT TIME ZONE,
	result VARCHAR(50) NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (thesis_id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id)
);

-- stage_steps: Pasos operativos y decisiones del flujo de cada etapa.
CREATE TABLE stage_steps (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	stage_code VARCHAR(30) NOT NULL,
	step_code VARCHAR(40) NOT NULL,
	order_index INTEGER NOT NULL,
	status VARCHAR(20) NOT NULL,
	cycles INTEGER NOT NULL,
	decision VARCHAR(20),
	reference VARCHAR(100),
	note TEXT,
	completed_by_user_id INTEGER,
	completed_at TIMESTAMP WITHOUT TIME ZONE,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	CONSTRAINT ck_stage_steps_status CHECK (status IN ('pendiente','en_proceso','completado','observado')),
	FOREIGN KEY(thesis_id) REFERENCES theses (id) ON DELETE CASCADE,
	FOREIGN KEY(completed_by_user_id) REFERENCES users (id),
	CONSTRAINT uq_stage_steps_thesis_step UNIQUE (thesis_id, stage_code, step_code)
);

-- thesis_meetings: Bitácora de reuniones y acuerdos de asesoría.
CREATE TABLE thesis_meetings (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	meeting_date TIMESTAMP WITHOUT TIME ZONE,
	agreement TEXT NOT NULL,
	advisor_signed BOOLEAN,
	student_signed BOOLEAN,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id) ON DELETE CASCADE
);

-- thesis_members: Integrantes adicionales de una tesis grupal; el principal está en theses.student_id.
CREATE TABLE thesis_members (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	student_id INTEGER NOT NULL,
	position INTEGER NOT NULL,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id),
	FOREIGN KEY(student_id) REFERENCES students (id),
	CONSTRAINT uq_thesis_member UNIQUE (thesis_id, student_id)
);

-- thesis_stages: Etapas Proyecto, Borrador y Sustentación con sus estados y fechas.
CREATE TABLE thesis_stages (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	code VARCHAR(30) NOT NULL,
	name VARCHAR(100) NOT NULL,
	order_index INTEGER NOT NULL,
	status VARCHAR(20),
	submitted_at TIMESTAMP WITHOUT TIME ZONE,
	completed_at TIMESTAMP WITHOUT TIME ZONE,
	subsanacion_due_date TIMESTAMP WITHOUT TIME ZONE,
	validated_by_user_id INTEGER,
	validated_at TIMESTAMP WITHOUT TIME ZONE,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	UNIQUE (thesis_id, code),
	FOREIGN KEY(thesis_id) REFERENCES theses (id) ON DELETE CASCADE,
	FOREIGN KEY(validated_by_user_id) REFERENCES users (id),
	UNIQUE (thesis_id, order_index)
);

-- documents: Metadatos y rutas de los documentos físicos asociados a tesis y etapa.
CREATE TABLE documents (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	name VARCHAR(255) NOT NULL,
	type VARCHAR(50),
	file_path VARCHAR(255) NOT NULL,
	thesis_stage_id INTEGER,
	file_hash VARCHAR(64),
	mime_type VARCHAR(120),
	uploaded_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id),
	FOREIGN KEY(thesis_stage_id) REFERENCES thesis_stages (id) ON DELETE SET NULL
);

-- stage_events: Historial de acciones y responsables del expediente por etapa.
CREATE TABLE stage_events (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	thesis_stage_id INTEGER,
	actor_user_id INTEGER,
	actor_role VARCHAR(20),
	event_type VARCHAR(50) NOT NULL,
	description TEXT NOT NULL,
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id) ON DELETE CASCADE,
	FOREIGN KEY(thesis_stage_id) REFERENCES thesis_stages (id) ON DELETE SET NULL,
	FOREIGN KEY(actor_user_id) REFERENCES users (id)
);

-- stage_observations: Observaciones generales del flujo de una etapa.
CREATE TABLE stage_observations (
	id SERIAL NOT NULL,
	thesis_stage_id INTEGER NOT NULL,
	author_user_id INTEGER NOT NULL,
	author_role VARCHAR(20) NOT NULL,
	category VARCHAR(30),
	content TEXT NOT NULL,
	status VARCHAR(20),
	created_at TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_stage_id) REFERENCES thesis_stages (id) ON DELETE CASCADE,
	FOREIGN KEY(author_user_id) REFERENCES users (id)
);

-- juries: Designación de titulares y reservas con trazabilidad de sustituciones.
CREATE TABLE juries (
	id SERIAL NOT NULL,
	thesis_id INTEGER NOT NULL,
	teacher_id INTEGER NOT NULL,
	role VARCHAR(50) NOT NULL,
	assigned_date TIMESTAMP WITHOUT TIME ZONE,
	status VARCHAR(50),
	acceptance_date TIMESTAMP WITHOUT TIME ZONE,
	acceptance_document_id INTEGER,
	reserve_slot SMALLINT,
	replaces_jury_id INTEGER,
	substituted_role VARCHAR(50),
	activated_at TIMESTAMP WITHOUT TIME ZONE,
	activation_reason TEXT,
	PRIMARY KEY (id),
	FOREIGN KEY(thesis_id) REFERENCES theses (id),
	FOREIGN KEY(replaces_jury_id) REFERENCES juries (id) ON DELETE SET NULL,
	FOREIGN KEY(acceptance_document_id) REFERENCES documents (id) ON DELETE SET NULL,
	FOREIGN KEY(teacher_id) REFERENCES teachers (id),
	CONSTRAINT ck_juries_reserve_slot CHECK (reserve_slot IS NULL OR reserve_slot IN (1, 2))
);

-- evaluations: Dictamen de un jurado para una etapa específica y rúbrica de sustentación.
CREATE TABLE evaluations (
	id SERIAL NOT NULL,
	jury_id INTEGER NOT NULL,
	eval_stage VARCHAR(20) NOT NULL,
	status VARCHAR(50),
	start_date TIMESTAMP WITHOUT TIME ZONE,
	due_date TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	completed_date TIMESTAMP WITHOUT TIME ZONE,
	rubric_dominio INTEGER,
	rubric_metodologia INTEGER,
	rubric_defensa INTEGER,
	rubric_total FLOAT,
	comments TEXT,
	PRIMARY KEY (id),
	CONSTRAINT uq_evaluation_jury_stage UNIQUE (jury_id, eval_stage),
	FOREIGN KEY(jury_id) REFERENCES juries (id)
);

-- observations: Observaciones detalladas vinculadas a una evaluación.
CREATE TABLE observations (
	id SERIAL NOT NULL,
	evaluation_id INTEGER NOT NULL,
	description TEXT NOT NULL,
	page_number INTEGER,
	line_number INTEGER,
	eval_stage VARCHAR(20),
	created_at TIMESTAMP WITHOUT TIME ZONE,
	status VARCHAR(50),
	PRIMARY KEY (id),
	FOREIGN KEY(evaluation_id) REFERENCES evaluations (id)
);
CREATE INDEX ix_stage_steps_thesis_id ON stage_steps (thesis_id);
CREATE INDEX ix_thesis_stages_thesis_id ON thesis_stages (thesis_id);
CREATE INDEX ix_documents_thesis_stage_id ON documents (thesis_stage_id);
CREATE INDEX ix_stage_events_thesis_id ON stage_events (thesis_id);
CREATE INDEX ix_stage_observations_thesis_stage_id ON stage_observations (thesis_stage_id);
CREATE UNIQUE INDEX uq_juries_thesis_reserve_slot ON juries (thesis_id, reserve_slot) WHERE UPPER(role) = 'ACCESITARIO' AND reserve_slot IS NOT NULL;

-- Roles iniciales; sin usuarios ni información personal.
INSERT INTO roles (id, name, description) VALUES
(1, 'ADMINISTRADOR', 'Administrador general'),
(2, 'SECRETARIA', 'Secretaría académica'),
(3, 'JURADO', 'Docente jurado o asesor'),
(4, 'TESISTA', 'Tesista o egresado');
SELECT setval(pg_get_serial_sequence('roles', 'id'), (SELECT MAX(id) FROM roles), true);
COMMIT;
