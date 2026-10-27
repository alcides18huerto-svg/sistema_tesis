-- =============================================================
-- MIGRACIÓN: Recuperación de contraseña por código de verificación
-- Base de datos: PostgreSQL
--
-- Flujo (backend/services/password_reset_service.py):
--   1. El usuario solicita un código -> se envía al correo institucional.
--   2. El usuario ingresa el código + nueva contraseña -> se restablece.
--
-- Aplica esta migración UNA sola vez sobre una base existente.
-- Si las columnas ya existen, PostgreSQL lanzará un aviso (no rompe nada).
-- =============================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(256) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_expires TIMESTAMP NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_sent_at TIMESTAMP NULL;

-- Comprobación posterior: debe devolver cuatro filas.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'users'
  AND column_name IN ('reset_code_hash', 'reset_code_expires',
                      'reset_code_attempts', 'reset_code_sent_at');
