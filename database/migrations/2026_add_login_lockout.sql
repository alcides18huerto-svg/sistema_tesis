-- =============================================================
-- MIGRACIÓN: Bloqueo escalonado por intentos fallidos de login
-- Base de datos: PostgreSQL
--
-- Política (backend/services/login_guard.py):
--   3 fallos -> 30 s | 4.º -> 1 min | 5.º -> 5 min | 6.º -> 10 min
--   7.º -> 30 min | 8.º -> 1 hora | 9.º -> suspensión de la cuenta
--
-- Aplica esta migración UNA sola vez sobre una base existente.
-- Si las columnas ya existen, PostgreSQL lanzará un aviso (no rompe nada).
-- =============================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP NULL;

-- Comprobación posterior: debe devolver tres filas.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'users'
  AND column_name IN ('failed_attempts', 'locked_until', 'suspended_at');
