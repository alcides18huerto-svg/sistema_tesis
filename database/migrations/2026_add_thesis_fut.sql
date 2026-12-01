-- =====================================================================
-- Migración: datos del Formulario Único de Trámite (FUT) del tesista
-- Idempotente. Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_thesis_fut.sql
-- =====================================================================

ALTER TABLE theses
    ADD COLUMN IF NOT EXISTS fut_request VARCHAR(255),
    ADD COLUMN IF NOT EXISTS fut_authority VARCHAR(255),
    ADD COLUMN IF NOT EXISTS fut_applicant_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS fut_applicant_type_other VARCHAR(120),
    ADD COLUMN IF NOT EXISTS fut_dni VARCHAR(15),
    ADD COLUMN IF NOT EXISTS fut_phone VARCHAR(30),
    ADD COLUMN IF NOT EXISTS fut_address VARCHAR(255),
    ADD COLUMN IF NOT EXISTS fut_email VARCHAR(120),
    ADD COLUMN IF NOT EXISTS fut_grounds TEXT,
    ADD COLUMN IF NOT EXISTS fut_place_date VARCHAR(150),
    ADD COLUMN IF NOT EXISTS fut_signature_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS fut_declaration BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS fut_signed_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_theses_fut_dni ON theses (fut_dni);
