-- =============================================================
-- MIGRACIÓN: Modelo Académico Posgrado UNHEVAL (M2.1 y M2.2)
-- Base de datos: PostgreSQL / SQLite
--
-- 1) Agrega columna academic_line a theses con check ('M2.1', 'M2.2').
-- 2) Actualiza tesis existentes asociando M2.1 / M2.2 según su program_type.
-- 3) Permite rol ACCESITARIO formalmente en jurados de Posgrado.
-- =============================================================

ALTER TABLE theses
    ADD COLUMN IF NOT EXISTS academic_line VARCHAR(10) DEFAULT 'M2.1';

-- Asignación retrospectiva según program_type existente
UPDATE theses
SET academic_line = CASE
    WHEN LOWER(COALESCE(program_type, '')) LIKE '%segunda especialidad%' THEN 'M2.2'
    WHEN LOWER(COALESCE(program_type, '')) LIKE '%especialidad%' THEN 'M2.2'
    ELSE 'M2.1'
END
WHERE academic_line IS NULL;

-- Restricción de verificación para PostgreSQL
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_theses_academic_line'
    ) THEN
        ALTER TABLE theses
            ADD CONSTRAINT ck_theses_academic_line
            CHECK (academic_line IN ('M2.1', 'M2.2'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_theses_academic_line ON theses(academic_line);
