-- =============================================================
-- MIGRACIÓN: Integridad de la terna y del expediente
-- Base de datos: PostgreSQL
--
-- 1) Un docente no puede repetir el mismo rol en la misma terna
--    (antes era posible insertar filas duplicadas vía API).
-- 2) El estado del expediente se restringe a los estados conocidos por el
--    motor de negocio: evita valores libres que rompen el semáforo y el flujo.
-- 3) Los estados de evaluación incluyen EN_CURSO (usado por el servicio).
-- 4) Código de expediente único cuando está informado.
-- 5) Índices de apoyo para las consultas por tesis/docente.
-- =============================================================

-- 1. Unicidad (thesis_id, teacher_id, role)
ALTER TABLE juries
    ADD CONSTRAINT uq_juries_thesis_teacher_role UNIQUE (thesis_id, teacher_id, role);

-- 2. Estados de tesis
ALTER TABLE theses
    ADD CONSTRAINT ck_theses_status CHECK (
        status IN ('REGISTRADO', 'EN_REVISION', 'OBSERVADO',
                   'APROBADO', 'RECHAZADO', 'SUSTENTADO')
    );

-- 3. Estados de evaluación
ALTER TABLE evaluations
    ADD CONSTRAINT ck_evaluations_status CHECK (
        status IN ('PENDIENTE', 'EN_CURSO', 'APROBADO', 'OBSERVADO', 'RECHAZADO')
    );

-- 4. Código de expediente único (los NULL no colisionan en PostgreSQL)
--    ATENCIÓN: solo se aplica si no existen duplicados. Para bases con datos
--    heredados usa el bloque condicional de
--    database/migrations/2026_expediente_code_uniqueness.sql, que informa los
--    duplicados en lugar de abortar la migración entera.
CREATE UNIQUE INDEX IF NOT EXISTS uq_theses_expediente_code
    ON theses (expediente_code)
    WHERE expediente_code IS NOT NULL;

-- 5. Índices de apoyo
CREATE INDEX IF NOT EXISTS idx_juries_thesis  ON juries (thesis_id);
CREATE INDEX IF NOT EXISTS idx_juries_teacher ON juries (teacher_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_jury ON evaluations (jury_id);
CREATE INDEX IF NOT EXISTS idx_documents_thesis ON documents (thesis_id);
CREATE INDEX IF NOT EXISTS idx_theses_student  ON theses (student_id);

-- Verificación: debe devolver las 4 restricciones creadas.
SELECT conname, contype
FROM pg_constraint
WHERE conname IN (
    'uq_juries_thesis_teacher_role',
    'ck_theses_status',
    'ck_evaluations_status'
)
ORDER BY conname;
