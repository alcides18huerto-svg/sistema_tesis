-- =====================================================================
-- Migración: plazo de 15 días hábiles para la subsanación del tesista.
-- Idempotente. Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_stage_subsanacion_deadline.sql
-- =====================================================================

ALTER TABLE thesis_stages
    ADD COLUMN IF NOT EXISTS subsanacion_due_date TIMESTAMP;
