-- =============================================================
-- MIGRACIÓN: Tesistas múltiples y carta de aceptación
-- Base de datos: PostgreSQL
--
-- 1) thesis_members: segundo tesista (modalidad grupal). El primer tesista
--    sigue siendo `theses.student_id` para no romper nada del código
--    existente; el segundo se registra aquí.
-- 2) theses.letter_number: número de la carta de aceptación del proyecto de
--    tesis (reemplaza la función que cumplía el "número de recibo / FUT").
-- 3) documents: se admiten Word (doc/docx) además de PDF.
--
-- Idempotente. Compatible con solicitudes previas: las filas existentes no
-- se tocan, y las columnas nuevas aceptan NULL.
-- Ejecutar:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_thesis_members_and_letter.sql
-- =============================================================

-- 1. Segundo tesista (modalidad grupal).
CREATE TABLE IF NOT EXISTS thesis_members (
    id          SERIAL PRIMARY KEY,
    thesis_id   INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
    student_id  INTEGER NOT NULL REFERENCES students(id),
    position    INTEGER NOT NULL DEFAULT 2 CHECK (position IN (2)),
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Un mismo tesista no puede aparecer dos veces en el mismo expediente.
    CONSTRAINT uq_thesis_member UNIQUE (thesis_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_thesis_members_thesis   ON thesis_members (thesis_id);
CREATE INDEX IF NOT EXISTS idx_thesis_members_student  ON thesis_members (student_id);

-- 2. Número de la carta de aceptación del proyecto.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS letter_number VARCHAR(100);

-- 3. El expediente admite Word además de PDF (solo documento de tesis).
--    (Los adjuntos de la solicitud son documentos aparte, no requieren CHECK.)
DO $$
BEGIN
    -- Sin CHECK previo sobre document.type: es VARCHAR libre y no hay nada
    -- que relajar. Se deja la nota como documentación del cambio.
    RAISE NOTICE 'documents.type admite WORD_TESIS desde el servicio (sin cambio de esquema).';
END $$;

-- Verificación: debe devolver thesis_members y letter_number.
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'thesis_members')
         THEN 'tabla thesis_members OK' ELSE 'FALTA thesis_members' END AS estado_tabla,
    CASE WHEN EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'theses' AND column_name = 'letter_number')
         THEN 'columna letter_number OK' ELSE 'FALTA letter_number' END AS estado_columna;
