-- =====================================================================
-- Migración: filtro administrativo de Secretaría (requisitos formales)
-- Idempotente. Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_formal_review.sql
-- =====================================================================

ALTER TABLE theses
    ADD COLUMN IF NOT EXISTS formal_review_status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    ADD COLUMN IF NOT EXISTS formal_review_note TEXT,
    ADD COLUMN IF NOT EXISTS formal_review_by INTEGER,
    ADD COLUMN IF NOT EXISTS formal_review_at TIMESTAMP;

UPDATE theses SET formal_review_status = 'PENDIENTE' WHERE formal_review_status IS NULL;
