PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL, -- 'admin', 'secretaria', 'jurado', 'estudiante', 'asesor'
    description TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role_id INTEGER NOT NULL,
    status TEXT CHECK(status IN ('activo', 'inactivo')) DEFAULT 'activo',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS theses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    resumen TEXT,
    objetivos TEXT,
    linea_investigacion TEXT NOT NULL,
    sublinea TEXT,
    student_id INTEGER NOT NULL,
    advisor_id INTEGER,
    phase TEXT CHECK(phase IN ('proyecto', 'borrador', 'sustentacion', 'finalizada')) DEFAULT 'proyecto',
    status TEXT CHECK(status IN ('en_proceso', 'observado', 'aprobado', 'listo_sustentacion', 'rechazado')) DEFAULT 'en_proceso',
    defense_date DATETIME,
    defense_location TEXT, -- Aula o enlace virtual
    defense_verdict TEXT CHECK(defense_verdict IN ('aprobado', 'desaprobado', 'aprobado_con_honores')),
    final_digital_path TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id),
    FOREIGN KEY (advisor_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS thesis_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thesis_id INTEGER NOT NULL,
    phase TEXT NOT NULL, -- 'proyecto', 'borrador', 'sustentacion', 'final'
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    version INTEGER DEFAULT 1,
    uploaded_by INTEGER NOT NULL,
    comments TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (thesis_id) REFERENCES theses(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS jury_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thesis_id INTEGER NOT NULL,
    jury_id INTEGER NOT NULL,
    role_jury TEXT CHECK(role_jury IN ('presidente', 'secretario', 'vocal')) NOT NULL,
    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (thesis_id) REFERENCES theses(id) ON DELETE CASCADE,
    FOREIGN KEY (jury_id) REFERENCES users(id),
    UNIQUE(thesis_id, role_jury)
);

CREATE TABLE IF NOT EXISTS observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thesis_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    phase TEXT NOT NULL,
    comment TEXT NOT NULL,
    status TEXT CHECK(status IN ('pendiente', 'resuelto')) DEFAULT 'pendiente',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (thesis_id) REFERENCES theses(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
