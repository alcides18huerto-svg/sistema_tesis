-- =================================================================
-- MIGRATION: 3-Stage Evaluation System (PROYECTO, BORRADOR, SUSTENTACION)
-- =================================================================
-- Adds stage-awareness to evaluations so each jury member evaluates
-- each stage independently. Also adds rubric scores for SUSTENTACION.
-- =================================================================

-- 1. Add eval_stage column to evaluations (nullable first for migration)
ALTER TABLE evaluations
    ADD COLUMN IF NOT EXISTS eval_stage VARCHAR(20) DEFAULT 'PROYECTO';

-- 2. Update existing evaluations to PROYECTO (legacy data)
UPDATE evaluations SET eval_stage = 'PROYECTO' WHERE eval_stage IS NULL;

-- 3. Make eval_stage NOT NULL
ALTER TABLE evaluations ALTER COLUMN eval_stage SET NOT NULL;

-- 4. Add unique constraint: one evaluation per jury per stage
-- First drop any duplicates (shouldn't exist in clean data)
ALTER TABLE evaluations
    ADD CONSTRAINT uq_evaluation_jury_stage UNIQUE (jury_id, eval_stage);

-- 5. Add rubric columns for SUSTENTACION stage
ALTER TABLE evaluations
    ADD COLUMN IF NOT EXISTS rubric_dominio INTEGER DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS rubric_metodologia INTEGER DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS rubric_defensa INTEGER DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS rubric_total FLOAT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS comments TEXT DEFAULT NULL;

-- 6. Add eval_stage to observations for filtering
ALTER TABLE observations
    ADD COLUMN IF NOT EXISTS eval_stage VARCHAR(20) DEFAULT NULL;

-- Sync existing observations with their evaluation's stage
UPDATE observations o
    SET eval_stage = e.eval_stage
    FROM evaluations e
    WHERE o.evaluation_id = e.id AND o.eval_stage IS NULL;

-- 7. Add current_stage and stage_status to theses if not present
ALTER TABLE theses
    ADD COLUMN IF NOT EXISTS current_stage VARCHAR(20) DEFAULT 'PROYECTO',
    ADD COLUMN IF NOT EXISTS stage_status VARCHAR(20) DEFAULT 'EN_REVISION';

-- Sync legacy data
UPDATE theses SET current_stage = 'PROYECTO' WHERE current_stage IS NULL;
UPDATE theses SET stage_status = status WHERE stage_status IS NULL;

-- 8. Add acceptance columns to juries
ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS acceptance_date TIMESTAMP NULL,
    ADD COLUMN IF NOT EXISTS acceptance_document_id INTEGER NULL REFERENCES documents(id) ON DELETE SET NULL;

-- 9. Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_evaluations_stage ON evaluations(eval_stage);
CREATE INDEX IF NOT EXISTS idx_theses_current_stage ON theses(current_stage);
CREATE INDEX IF NOT EXISTS idx_juries_acceptance_doc ON juries(acceptance_document_id);
