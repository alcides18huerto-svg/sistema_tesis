-- =============================================================
-- SCHEMA SQL - SISTEMA DE TESIS UNHEVAL
-- Base de datos: PostgreSQL
-- =============================================================

-- Roles
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(255)
);

-- Users
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    is_active BOOLEAN DEFAULT TRUE,
    -- Bloqueo escalonado por intentos fallidos de login (ver login_guard.py)
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMP NULL,
    suspended_at TIMESTAMP NULL,
    -- Recuperación de contraseña por código de verificación al correo
    reset_code_hash VARCHAR(256) NULL,
    reset_code_expires TIMESTAMP NULL,
    reset_code_attempts INTEGER NOT NULL DEFAULT 0,
    reset_code_sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Students
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
    student_code VARCHAR(20) UNIQUE NOT NULL,
    faculty VARCHAR(100) NOT NULL,
    school VARCHAR(100) NOT NULL
);

-- Teachers
CREATE TABLE IF NOT EXISTS teachers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
    teacher_code VARCHAR(20) UNIQUE NOT NULL,
    department VARCHAR(100) NOT NULL,
    academic_degree VARCHAR(50),
    -- PRINCIPAL: siempre revisa | AUXILIAR / AUDITOR: se eligen al azar
    category VARCHAR(20) NOT NULL DEFAULT 'AUXILIAR'
        CHECK (category IN ('PRINCIPAL', 'AUXILIAR', 'AUDITOR'))
);

-- Theses
CREATE TABLE IF NOT EXISTS theses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    advisor_name VARCHAR(255),
    expediente_code VARCHAR(100),
    student_id INTEGER NOT NULL REFERENCES students(id),
    status VARCHAR(50) DEFAULT 'REGISTRADO',
    submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approval_date TIMESTAMP,
    file_path VARCHAR(255)
);

-- Documents
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER NOT NULL REFERENCES theses(id),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50),
    file_path VARCHAR(255) NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Juries
CREATE TABLE IF NOT EXISTS juries (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER NOT NULL REFERENCES theses(id),
    teacher_id INTEGER NOT NULL REFERENCES teachers(id),
    role VARCHAR(50) NOT NULL,
    assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'ASIGNADO'
);

-- Evaluations
CREATE TABLE IF NOT EXISTS evaluations (
    id SERIAL PRIMARY KEY,
    jury_id INTEGER NOT NULL REFERENCES juries(id),
    status VARCHAR(50) DEFAULT 'PENDIENTE',
    start_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    due_date TIMESTAMP NOT NULL,
    completed_date TIMESTAMP
);

-- Observations
CREATE TABLE IF NOT EXISTS observations (
    id SERIAL PRIMARY KEY,
    evaluation_id INTEGER NOT NULL REFERENCES evaluations(id),
    description TEXT NOT NULL,
    page_number INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'ACTIVA'
);

-- Dictamenes
CREATE TABLE IF NOT EXISTS dictamenes (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER UNIQUE NOT NULL REFERENCES theses(id),
    document_path VARCHAR(255) NOT NULL,
    issued_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    result VARCHAR(50) NOT NULL
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    message VARCHAR(255) NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Holidays
CREATE TABLE IF NOT EXISTS holidays (
    id SERIAL PRIMARY KEY,
    date DATE UNIQUE NOT NULL,
    description VARCHAR(100) NOT NULL
);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(255) NOT NULL,
    entity_type VARCHAR(50),
    entity_id INTEGER,
    ip_address VARCHAR(50),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- AI Predictions
CREATE TABLE IF NOT EXISTS ai_predictions (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER NOT NULL REFERENCES theses(id),
    model_name VARCHAR(100) NOT NULL,
    prediction_result TEXT NOT NULL,
    confidence_score FLOAT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_theses_status ON theses(status);
CREATE INDEX idx_teachers_category ON teachers(category);
CREATE INDEX idx_evaluations_status ON evaluations(status);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX idx_audit_timestamp ON audit_logs(timestamp);
