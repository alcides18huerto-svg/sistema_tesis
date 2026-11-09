-- =============================================================
-- MIGRACIÓN: Asesor de tesis como FK real (C-1 + DB-1)
-- Base de datos: PostgreSQL
-- Ejecutar en este orden:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_thesis_advisor_fk.sql
--
-- Motivo: el control de acceso comparaba `theses.advisor_name` (texto) con
-- el nombre del usuario, de modo que cualquier docente con un apellido común
-- ("Quispe", "Flores") obtenía acceso a tesis ajenas. El asesor pasa a ser
-- una relación por ID y `advisor_name` queda solo como etiqueta de pantalla.
--
-- La migración es idempotente y NO borra datos: si el nombre no se puede
-- vincular con exactitud, la columna queda NULL y la fila se reporta al final.
-- =============================================================

-- 1. Nueva columna
ALTER TABLE theses
    ADD COLUMN IF NOT EXISTS advisor_teacher_id INTEGER REFERENCES teachers(id);

-- 2. Backfill: vínculo por coincidencia EXACTA de nombre normalizado.
--    Se exige que la coincidencia sea única para no adivinar (una ambigüedad
--    deja el campo en NULL antes que asignar un asesor incorrecto).
WITH candidatos AS (
    SELECT
        t.id                         AS thesis_id,
        te.id                        AS teacher_id,
        UPPER(TRIM(TRIM(t.advisor_name))) AS texto_tesis,
        UPPER(TRIM(CONCAT_WS(' ', u.first_name, u.last_name))) AS nombre_docente,
        COUNT(*) OVER (
            PARTITION BY UPPER(TRIM(TRIM(t.advisor_name)))
        )                            AS coincidencias
    FROM theses t
    JOIN teachers te ON te.user_id IS NOT NULL
    JOIN users u     ON u.id = te.user_id
    WHERE t.advisor_teacher_id IS NULL
      AND t.advisor_name IS NOT NULL
      AND TRIM(t.advisor_name) <> ''
)
UPDATE theses t
SET advisor_teacher_id = c.teacher_id
FROM candidatos c
WHERE t.id = c.thesis_id
  AND c.coincidencias = 1
  AND c.texto_tesis = c.nombre_docente;

-- 3. Índice de apoyo para el control de acceso y el listado por asesor.
CREATE INDEX IF NOT EXISTS idx_theses_advisor_teacher_id
    ON theses (advisor_teacher_id);

-- 4. Informe de filas que quedaron sin vínculo (revisión manual obligatoria).
--    Cada fila de este informe es un asesor escrito a mano que no coincide
--    con ningún docente registrado: Secretaría debe corregirlo con
--    PUT /api/theses/<id> enviando `advisor_teacher_id`.
SELECT
    t.id                                   AS thesis_id,
    t.advisor_name                         AS asesor_texto,
    t.expediente_code,
    'sin coincidencia única con teachers'  AS motivo
FROM theses t
WHERE t.advisor_teacher_id IS NULL
  AND t.advisor_name IS NOT NULL
  AND TRIM(t.advisor_name) <> ''
ORDER BY t.id;
