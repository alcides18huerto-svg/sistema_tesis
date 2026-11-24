-- =====================================================================
-- Migración: configuración del asistente de revisión de tesis con IA
-- externa (LLM compatible con OpenAI), gestionada desde el panel de
-- administración. La API key se guarda cifrada en api_key_enc.
--
-- Aplicar con:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_ai_llm_config.sql
-- (el backend también la crea automáticamente en el primer acceso)
-- =====================================================================

CREATE TABLE IF NOT EXISTS ai_llm_config (
    id            INTEGER PRIMARY KEY DEFAULT 1,
    base_url      VARCHAR(255) NOT NULL DEFAULT 'https://api.openai.com/v1',
    api_key_enc   TEXT,
    model_name    VARCHAR(120) NOT NULL DEFAULT 'gpt-4o-mini',
    enabled       BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_at    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by    INTEGER
);

-- Si la tabla ya existía (creada por SQLAlchemy en runtime), su columna
-- updated_at puede no tener DEFAULT a nivel de BD: lo garantizamos aquí.
ALTER TABLE ai_llm_config ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP;

-- Fila única de configuración
INSERT INTO ai_llm_config (id, base_url, model_name, enabled, updated_at)
VALUES (1, 'https://api.openai.com/v1', 'gpt-4o-mini', FALSE, CURRENT_TIMESTAMP)
ON CONFLICT (id) DO NOTHING;
