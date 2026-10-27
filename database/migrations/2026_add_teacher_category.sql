-- =============================================================
-- MIGRACION: categoria docente (PRINCIPAL / AUXILIAR / AUDITOR)
-- =============================================================
-- Regla de negocio:
--   * Los docentes PRINCIPALES siempre revisan (integran la terna obligatoria).
--   * Los AUXILIARES y AUDITORES se eligen al azar (1 de cada uno por terna).
--
-- Los docentes existentes quedan como AUXILIAR para no romper nada; el
-- administrador los reclasifica desde "Gestion de Usuarios".
-- Ejecutar en PostgreSQL:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_teacher_category.sql

ALTER TABLE teachers
    ADD COLUMN IF NOT EXISTS category VARCHAR(20) NOT NULL DEFAULT 'AUXILIAR';

-- Solo se admiten las tres categorias oficiales.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_teachers_category'
    ) THEN
        ALTER TABLE teachers
            ADD CONSTRAINT ck_teachers_category
            CHECK (category IN ('PRINCIPAL', 'AUXILIAR', 'AUDITOR'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_teachers_category ON teachers(category);

-- Reclasificacion inicial (ajustar segun la plena docente real de la UNHEVAL):
-- UPDATE teachers SET category = 'PRINCIPAL' WHERE teacher_code IN ('DOC-0001', 'DOC-0002');
