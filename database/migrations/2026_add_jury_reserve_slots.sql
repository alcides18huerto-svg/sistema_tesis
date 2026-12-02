-- =====================================================================
-- Migración: identifica los dos accesitarios de reserva por expediente.
-- Es idempotente y conserva las asignaciones anteriores.
--
-- Los antiguos cargos AUXILIAR/AUDITOR se convierten en reservas cuando no
-- existe ya un accesitario para su misma posición. Las filas que no puedan
-- convertirse sin colisionar se bloquean en reserva y quedan para revisión
-- administrativa; nunca se conservan como evaluadores activos.
-- =====================================================================

ALTER TABLE juries
    ADD COLUMN IF NOT EXISTS reserve_slot SMALLINT;

-- Una instalación que ya tuvo una versión preliminar de la columna puede
-- contener valores fuera de rango; se liberan antes de imponer la restricción.
UPDATE juries
SET reserve_slot = NULL
WHERE reserve_slot IS NOT NULL
  AND reserve_slot NOT IN (1, 2);

-- Normalizar aliases que una versión intermedia pudo persistir.
UPDATE juries AS legacy
SET role = 'ACCESITARIO',
    reserve_slot = CASE UPPER(legacy.role)
        WHEN 'ACCESITARIO_1' THEN 1
        WHEN 'ACCESITARIO_2' THEN 2
    END
WHERE UPPER(legacy.role) IN ('ACCESITARIO_1', 'ACCESITARIO_2')
  AND NOT EXISTS (
      SELECT 1
      FROM juries AS occupied
      WHERE occupied.thesis_id = legacy.thesis_id
        AND UPPER(occupied.role) = 'ACCESITARIO'
        AND occupied.reserve_slot = CASE UPPER(legacy.role)
            WHEN 'ACCESITARIO_1' THEN 1
            WHEN 'ACCESITARIO_2' THEN 2
        END
  );

-- AUXILIAR/AUDITOR eran complementos activos en versiones previas. En el
-- flujo vigente pasan a ser Accesitario 1/2 y se les revoca el acceso hasta
-- una activación formal.
UPDATE juries AS legacy
SET role = 'ACCESITARIO',
    reserve_slot = CASE UPPER(legacy.role)
        WHEN 'AUXILIAR' THEN 1
        WHEN 'AUDITOR' THEN 2
    END
WHERE UPPER(legacy.role) IN ('AUXILIAR', 'AUDITOR')
  AND NOT EXISTS (
      SELECT 1
      FROM juries AS occupied
      WHERE occupied.thesis_id = legacy.thesis_id
        AND UPPER(occupied.role) = 'ACCESITARIO'
        AND occupied.reserve_slot = CASE UPPER(legacy.role)
            WHEN 'AUXILIAR' THEN 1
            WHEN 'AUDITOR' THEN 2
        END
  );

-- Una reserva solo puede ser activa si existe trazabilidad completa de la
-- activación. Las designaciones antiguas sin esa evidencia vuelven a reserva.
UPDATE juries
SET status = 'EN_RESERVA',
    replaces_jury_id = NULL,
    substituted_role = NULL,
    activated_at = NULL,
    activation_reason = NULL
WHERE UPPER(role) = 'ACCESITARIO'
  AND UPPER(COALESCE(status, '')) IN ('ASIGNADO', 'ACEPTADO')
  AND (
      activated_at IS NULL
      OR replaces_jury_id IS NULL
      OR UPPER(COALESCE(substituted_role, '')) NOT IN ('PRESIDENTE', 'SECRETARIO', 'VOCAL')
  );

-- Si un alias no pudo convertirse por una colisión histórica, también queda
-- explícitamente bloqueado. El backend lo trata como reserva no activada.
UPDATE juries
SET status = 'EN_RESERVA'
WHERE UPPER(role) IN ('AUXILIAR', 'AUDITOR', 'ACCESITARIO_1', 'ACCESITARIO_2')
  AND UPPER(COALESCE(status, '')) IN ('ASIGNADO', 'ACEPTADO');

-- Conservar la primera posición histórica y liberar las duplicadas antes de
-- crear el índice único parcial.
WITH duplicate_slots AS (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY thesis_id, reserve_slot
               ORDER BY id
           ) AS position
    FROM juries
    WHERE UPPER(role) = 'ACCESITARIO'
      AND reserve_slot IS NOT NULL
)
UPDATE juries AS jury
SET reserve_slot = NULL
FROM duplicate_slots
WHERE jury.id = duplicate_slots.id
  AND duplicate_slots.position > 1;

-- Las filas antiguas con rol ACCESITARIO sin posición se enumeran usando los
-- espacios libres (1 y/o 2). Si hubiese más de dos reservas históricas, las
-- adicionales se conservan sin posición y no pueden entrar al flujo vigente.
WITH reserve_theses AS (
    SELECT DISTINCT thesis_id
    FROM juries
    WHERE UPPER(role) = 'ACCESITARIO'
),
free_slots AS (
    SELECT reserve_theses.thesis_id,
           slots.slot,
           ROW_NUMBER() OVER (
               PARTITION BY reserve_theses.thesis_id
               ORDER BY slots.slot
           ) AS position
    FROM reserve_theses
    CROSS JOIN (VALUES (CAST(1 AS SMALLINT)), (CAST(2 AS SMALLINT))) AS slots(slot)
    WHERE NOT EXISTS (
        SELECT 1
        FROM juries AS occupied
        WHERE occupied.thesis_id = reserve_theses.thesis_id
          AND UPPER(occupied.role) = 'ACCESITARIO'
          AND occupied.reserve_slot = slots.slot
    )
),
unnumbered_reserves AS (
    SELECT id,
           thesis_id,
           ROW_NUMBER() OVER (
               PARTITION BY thesis_id
               ORDER BY id
           ) AS position
    FROM juries
    WHERE UPPER(role) = 'ACCESITARIO'
      AND reserve_slot IS NULL
)
UPDATE juries AS jury
SET reserve_slot = free_slots.slot
FROM unnumbered_reserves
JOIN free_slots
  ON free_slots.thesis_id = unnumbered_reserves.thesis_id
 AND free_slots.position = unnumbered_reserves.position
WHERE jury.id = unnumbered_reserves.id;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ck_juries_reserve_slot'
    ) THEN
        ALTER TABLE juries
            ADD CONSTRAINT ck_juries_reserve_slot
            CHECK (reserve_slot IS NULL OR reserve_slot IN (1, 2));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_juries_thesis_reserve_slot
    ON juries (thesis_id, reserve_slot)
    WHERE UPPER(role) = 'ACCESITARIO' AND reserve_slot IS NOT NULL;
