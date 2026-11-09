-- =============================================================
-- MIGRACIÓN: unicidad del código de expediente (condicional)
-- Base de datos: PostgreSQL
--
-- La unicidad de `theses.expediente_code` NO puede imponerse a ciegas: los
-- datos heredados pueden tener códigos repetidos asignados a tesis distintas.
-- Este script aplica el índice único solo si no hay duplicados y, si los hay,
-- los lista para que Secretaría corrija el código antes de reintentar.
--
-- Ejecutar:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_expediente_code_uniqueness.sql
-- =============================================================

-- 1. Informe de duplicados (revisar antes de aplicar).
SELECT
    expediente_code,
    COUNT(*)                                AS veces,
    string_agg(id::text, ', ' ORDER BY id)  AS thesis_ids
FROM theses
WHERE expediente_code IS NOT NULL
  AND TRIM(expediente_code) <> ''
GROUP BY expediente_code
HAVING COUNT(*) > 1
ORDER BY veces DESC;

-- 2. Índice único solo si no hay duplicados.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM theses
        WHERE expediente_code IS NOT NULL
          AND TRIM(expediente_code) <> ''
        GROUP BY expediente_code
        HAVING COUNT(*) > 1
    ) THEN
        RAISE NOTICE 'No se crea uq_theses_expediente_code: existen codigos duplicados. Corrija el listado anterior.';
    ELSE
        CREATE UNIQUE INDEX IF NOT EXISTS uq_theses_expediente_code
            ON theses (expediente_code)
            WHERE expediente_code IS NOT NULL;
        RAISE NOTICE 'Indice uq_theses_expediente_code creado.';
    END IF;
END $$;

-- 3. Estado final.
SELECT indexname FROM pg_indexes
WHERE tablename = 'theses' AND indexname = 'uq_theses_expediente_code';
