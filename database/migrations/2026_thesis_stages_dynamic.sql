-- =============================================================
-- Migración: Flujo de Etapas Dinámico (3 etapas secuenciales)
-- Compatible PostgreSQL y SQLite (sintaxis portable).
-- 1=Proyecto de Tesis, 2=Borrador de Tesis, 3=Sustentación
-- =============================================================

CREATE TABLE IF NOT EXISTS thesis_stages (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    order_index INTEGER NOT NULL CHECK (order_index IN (1,2,3)),
    status VARCHAR(20) NOT NULL DEFAULT 'pendiente'
        CHECK (status IN ('pendiente','en_proceso','en_revision','completado','observado')),
    submitted_at TIMESTAMP,
    completed_at TIMESTAMP,
    validated_by_user_id INTEGER REFERENCES users(id),
    validated_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (thesis_id, order_index),
    UNIQUE (thesis_id, code)
);
CREATE INDEX IF NOT EXISTS idx_thesis_stages_thesis ON thesis_stages(thesis_id);
CREATE INDEX IF NOT EXISTS idx_thesis_stages_status ON thesis_stages(status);

-- Documentos vinculados a una etapa concreta (PDFs por fase)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS thesis_stage_id INTEGER REFERENCES thesis_stages(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_documents_stage ON documents(thesis_stage_id);

-- Observaciones del asesor/jurado/secretaría por etapa (sin depender de evaluations)
CREATE TABLE IF NOT EXISTS stage_observations (
    id SERIAL PRIMARY KEY,
    thesis_stage_id INTEGER NOT NULL REFERENCES thesis_stages(id) ON DELETE CASCADE,
    author_user_id INTEGER NOT NULL REFERENCES users(id),
    author_role VARCHAR(20) NOT NULL CHECK (author_role IN ('ESTUDIANTE','DOCENTE','JURADO','SECRETARIA','ADMINISTRADOR')),
    category VARCHAR(30) NOT NULL DEFAULT 'general'
        CHECK (category IN ('general','metodologia','apa','formato','etica','contenido')),
    content TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'activa' CHECK (status IN ('activa','resuelta')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_stage_obs_stage ON stage_observations(thesis_stage_id);

-- Bitácora de eventos del flujo (trazabilidad / Panel de Seguimiento)
CREATE TABLE IF NOT EXISTS stage_events (
    id SERIAL PRIMARY KEY,
    thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
    thesis_stage_id INTEGER REFERENCES thesis_stages(id) ON DELETE SET NULL,
    actor_user_id INTEGER REFERENCES users(id),
    actor_role VARCHAR(20),
    event_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_stage_events_thesis ON stage_events(thesis_id, created_at);
