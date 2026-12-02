-- Normaliza los roles complementarios legados como accesitarios en reserva.
-- Los accesitarios no evalúan ni acceden al expediente hasta que Secretaría
-- los habilita expresamente en reemplazo de un titular.
UPDATE juries
SET role = 'ACCESITARIO',
    status = 'EN_RESERVA'
WHERE UPPER(role) IN ('AUXILIAR', 'AUDITOR')
  AND replaces_jury_id IS NULL;

DELETE FROM evaluations
WHERE jury_id IN (
    SELECT id
    FROM juries
    WHERE role = 'ACCESITARIO'
      AND status = 'EN_RESERVA'
      AND replaces_jury_id IS NULL
);
