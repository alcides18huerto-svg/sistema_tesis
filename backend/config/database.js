const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.resolve(__dirname, '../../database/unheval_tesis.db');
const db = new DatabaseSync(dbPath);

// Configuración recomendada para máxima concurrencia y seguridad institucional
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA synchronous = NORMAL;');

module.exports = db;
