-- =====================================================================
-- Migración: blocklist persistente de tokens JWT revocados
-- Base de datos: PostgreSQL
--
-- Sustituye al set en memoria usado hasta ahora para el logout. Sin esta
-- tabla, los tokens revocados vuelven a ser válidos tras reiniciar Flask.
--
-- Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_revoked_tokens.sql
-- Idempotente.
-- =====================================================================

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti         VARCHAR(64) PRIMARY KEY,
    revoked_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at  TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens (expires_at);
