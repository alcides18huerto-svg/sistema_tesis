-- Renombra los roles DOCENTE -> JURADO y ESTUDIANTE -> TESISTA.
-- Idempotente para PostgreSQL.
UPDATE roles SET name = 'JURADO'  WHERE name = 'DOCENTE';
UPDATE roles SET name = 'TESISTA' WHERE name = 'ESTUDIANTE';

-- Valores ya almacenados con los nombres antiguos
UPDATE stage_observations SET author_role = 'JURADO'  WHERE author_role = 'DOCENTE';
UPDATE stage_observations SET author_role = 'TESISTA' WHERE author_role = 'ESTUDIANTE';
UPDATE stage_events       SET actor_role  = 'JURADO'  WHERE actor_role  = 'DOCENTE';
UPDATE stage_events       SET actor_role  = 'TESISTA' WHERE actor_role  = 'ESTUDIANTE';

-- Reemplazar el CHECK de author_role si existe (nombre autogenerado por Postgres)
DO $$
DECLARE c RECORD;
BEGIN
    FOR c IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'stage_observations'
          AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) ILIKE '%author_role%'
    LOOP
        EXECUTE format('ALTER TABLE stage_observations DROP CONSTRAINT %I', c.conname);
    END LOOP;
    ALTER TABLE stage_observations
        ADD CONSTRAINT stage_observations_author_role_check
        CHECK (author_role IN ('TESISTA','JURADO','SECRETARIA','ADMINISTRADOR'));
END $$;
