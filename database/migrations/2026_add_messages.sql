-- Mensajería bidireccional Tesista ↔ Secretaría con archivos adjuntos.
CREATE TABLE IF NOT EXISTS messages (
    id               SERIAL PRIMARY KEY,
    thesis_id        INTEGER REFERENCES theses(id) ON DELETE CASCADE,
    sender_id        INTEGER NOT NULL REFERENCES users(id),
    recipient_id     INTEGER REFERENCES users(id),
    recipient_role   VARCHAR(20),
    content          TEXT NOT NULL,
    attachment_path  VARCHAR(255),
    attachment_name  VARCHAR(255),
    is_read          BOOLEAN NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_messages_thesis ON messages(thesis_id);
CREATE INDEX IF NOT EXISTS ix_messages_recipient_role ON messages(recipient_role);
CREATE INDEX IF NOT EXISTS ix_messages_sender ON messages(sender_id);
