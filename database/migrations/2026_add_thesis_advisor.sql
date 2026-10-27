-- =============================================================
-- MIGRACIÓN: Docente Asesor y Número de Expediente en Tesis
-- Base de datos: PostgreSQL
--
-- Aplica esta migración UNA sola vez sobre una base existente para
-- que el "Docente Asesor Designado" deje de guardarse en el vacío.
-- Si la columna ya existe, PostgreSQL lanzará un aviso (no rompe nada).
-- =============================================================

ALTER TABLE theses ADD COLUMN IF NOT EXISTS advisor_name VARCHAR(255);
ALTER TABLE theses ADD COLUMN IF NOT EXISTS expediente_code VARCHAR(100);

-- Comprobación posterior: debe devolver dos filas.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'theses'
  AND column_name IN ('advisor_name', 'expediente_code');
