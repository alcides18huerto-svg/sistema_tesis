-- =============================================================
-- MIGRACIÓN: Pasos del flujo por etapa (Proyecto, Borrador, Sustentación, Cierre)
-- Base de datos: PostgreSQL
--
-- Cada expediente recorre, en orden, los pasos definidos en
-- backend/services/workflow_definition.py. Esta tabla guarda el estado de
-- cada paso, quién lo completó y cuándo. No modifica tablas existentes.
-- Idempotente.
-- Ejecutar:
--   psql -U postgres -d tesis_unheval_db -f database/migrations/2026_stage_steps_workflow.sql
-- =============================================================

CREATE TABLE IF NOT EXISTS stage_steps (
    id                   SERIAL PRIMARY KEY,
    thesis_id            INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
    stage_code           VARCHAR(30) NOT NULL
        CHECK (stage_code IN ('PROYECTO', 'BORRADOR', 'SUSTENTACION', 'CIERRE')),
    step_code            VARCHAR(40) NOT NULL,
    order_index          INTEGER NOT NULL,
    status               VARCHAR(20) NOT NULL DEFAULT 'pendiente'
        CONSTRAINT ck_stage_steps_status
        CHECK (status IN ('pendiente', 'en_proceso', 'completado', 'observado')),
    cycles               INTEGER NOT NULL DEFAULT 0,
    decision             VARCHAR(20),
    reference            VARCHAR(100),
    note                 TEXT,
    completed_by_user_id INTEGER REFERENCES users(id),
    completed_at         TIMESTAMP,
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_stage_steps_thesis_step UNIQUE (thesis_id, stage_code, step_code)
);

CREATE INDEX IF NOT EXISTS idx_stage_steps_thesis ON stage_steps (thesis_id, stage_code, order_index);
