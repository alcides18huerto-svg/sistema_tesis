-- =============================================================
-- MIGRACIÓN: Trazabilidad de activación de jurados accesitarios
-- Base de datos: PostgreSQL / SQLite
--
-- Regla de negocio:
--   3 jurados principales (PRESIDENTE, SECRETARIO, VOCAL) + 2 accesitarios.
--   Los accesitarios inician en estado 'EN_RESERVA' sin acceso a archivos
--   ni evaluación activa; solo cuando un titular incumple se les da paso
--   registrando reemplazo, cargo asumido, fecha y motivo.
-- =============================================================

ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS replaces_jury_id INTEGER NULL REFERENCES juries(id) ON DELETE SET NULL;

ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS substituted_role VARCHAR(50) NULL;

ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS activated_at TIMESTAMP NULL;

ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS activation_reason TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_juries_replaces ON juries(replaces_jury_id);
CREATE INDEX IF NOT EXISTS idx_juries_status ON juries(status);

-- Habilitar por defecto los 2 accesitarios en Posgrado si no existía ajuste previo
INSERT INTO system_settings (key, value)
VALUES ('accesitarios_enabled', '1')
ON CONFLICT (key) DO NOTHING;
