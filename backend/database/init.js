const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbDir = path.resolve(__dirname, '../../database');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'unheval_tesis.db');
const db = new DatabaseSync(dbPath);

console.log('Inicializando base de datos SQLite con WAL...');

// Configuración WAL y claves foráneas
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA synchronous = NORMAL;');

// Ejecutar schema.sql
const schemaPath = path.resolve(__dirname, 'schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf8');
db.exec(schemaSql);

// Sembrar roles iniciales
const roles = [
    { name: 'admin', description: 'Administrador del sistema con control global y auditoría' },
    { name: 'secretaria', description: 'Secretaría académica para gestión y programación' },
    { name: 'jurado', description: 'Miembro del jurado evaluador' },
    { name: 'asesor', description: 'Docente asesor de tesis' },
    { name: 'estudiante', description: 'Estudiante tesista de la UNHEVAL' }
];

const insertRoleStmt = db.prepare(`
    INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)
`);

for (const r of roles) {
    insertRoleStmt.run(r.name, r.description);
}

// Obtener IDs de roles
const getRoleId = (name) => {
    const row = db.prepare('SELECT id FROM roles WHERE name = ?').get(name);
    return row ? row.id : null;
};

const adminRoleId = getRoleId('admin');
const secRoleId = getRoleId('secretaria');
const juryRoleId = getRoleId('jurado');
const advisorRoleId = getRoleId('asesor');
const studentRoleId = getRoleId('estudiante');

// Sembrar usuarios de prueba (Password por defecto: unheval2026)
const defaultPasswordHash = bcrypt.hashSync('unheval2026', 10);

const users = [
    { username: 'admin', email: 'admin@unheval.edu.pe', full_name: 'Dr. Administrador General', role_id: adminRoleId },
    { username: 'secretaria', email: 'secretaria@unheval.edu.pe', full_name: 'Lic. Secretaria Académica', role_id: secRoleId },
    { username: 'jurado1', email: 'jurado1@unheval.edu.pe', full_name: 'Dr. Carlos Mendoza (Jurado)', role_id: juryRoleId },
    { username: 'jurado2', email: 'jurado2@unheval.edu.pe', full_name: 'Dra. Elena Torres (Jurado)', role_id: juryRoleId },
    { username: 'jurado3', email: 'jurado3@unheval.edu.pe', full_name: 'Mg. Roberto Gómez (Jurado)', role_id: juryRoleId },
    { username: 'asesor1', email: 'asesor1@unheval.edu.pe', full_name: 'Dr. Mario Asesor', role_id: advisorRoleId },
    { username: 'estudiante1', email: 'estudiante1@unheval.edu.pe', full_name: 'Juan Pérez (Estudiante)', role_id: studentRoleId }
];

const insertUserStmt = db.prepare(`
    INSERT OR IGNORE INTO users (username, email, password_hash, full_name, role_id, status)
    VALUES (?, ?, ?, ?, ?, 'activo')
`);

for (const u of users) {
    insertUserStmt.run(u.username, u.email, defaultPasswordHash, u.full_name, u.role_id);
}

console.log('Base de datos inicializada y sembrada correctamente.');
console.log(`Archivo SQLite: ${dbPath}`);
