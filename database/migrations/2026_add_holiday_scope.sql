-- =====================================================================
-- Migración: alcance de los feriados (nacional / Huánuco / institucional)
-- Idempotente. Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_holiday_scope.sql
-- =====================================================================

ALTER TABLE holidays
    ADD COLUMN IF NOT EXISTS scope VARCHAR(20) NOT NULL DEFAULT 'NACIONAL';

ALTER TABLE holidays ADD CONSTRAINT ck_holidays_scope
    CHECK (scope IN ('NACIONAL', 'REGIONAL_HUANUCO', 'INSTITUCIONAL'))
    NOT VALID;

UPDATE holidays SET scope = 'NACIONAL' WHERE scope IS NULL;
