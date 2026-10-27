-- Migración: metadatos de documentos (hash de integridad y mimetype)
-- Soporta PDF, Word/Office y carpetas comprimidas (.zip)

ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS file_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS mime_type VARCHAR(120);
