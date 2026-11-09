"""
Script de migración y actualización para soporte de Posgrado Psicología (UNHEVAL).
Agrega las columnas y tablas requeridas por el Manual de Procedimientos y Arquitectura de Sistema.
"""
import sys
import os

# Ajustar path
basedir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if basedir not in sys.path:
    sys.path.insert(0, basedir)

from backend.app import create_app
from backend.extensions import db

def apply_migration():
    app = create_app()
    with app.app_context():
        print("[MIGRATION] Verificando y aplicando columnas de Posgrado Psicología...")
        engine = db.engine
        dialect_name = engine.dialect.name

        columns_theses = [
            ("stage", "INTEGER DEFAULT 1"),
            ("cut_code", "VARCHAR(50)"),
            ("program_type", "VARCHAR(100) DEFAULT 'Maestría en Psicología'"),
            ("research_line", "VARCHAR(150) DEFAULT 'Psicología Clínica y de la Salud'"),
            ("turnitin_percentage", "FLOAT"),
            ("turnitin_status", "VARCHAR(50) DEFAULT 'PENDIENTE'"),
            ("turnitin_file_path", "VARCHAR(255)"),
            ("ethics_approved", "BOOLEAN DEFAULT FALSE"),
            ("ethics_checklist", "TEXT"),
            ("resolution_number", "VARCHAR(100)"),
            ("resolution_date", "TIMESTAMP"),
            ("defense_date", "TIMESTAMP"),
            ("defense_modality", "VARCHAR(50) DEFAULT 'PRESENCIAL'"),
            ("defense_location", "VARCHAR(255)"),
            ("defense_result", "VARCHAR(50)"),
            ("defense_score", "FLOAT"),
            ("defense_act_number", "VARCHAR(100)"),
            ("defense_act_signed", "BOOLEAN DEFAULT FALSE"),
            ("repository_status", "VARCHAR(50) DEFAULT 'PENDIENTE'"),
            ("repository_url", "VARCHAR(255)"),
        ]

        columns_teachers = [
            ("research_line", "VARCHAR(150) DEFAULT 'Psicología Clínica y de la Salud'"),
            ("max_advising_capacity", "INTEGER DEFAULT 5"),
        ]

        columns_observations = [
            ("line_number", "INTEGER"),
        ]

        # En PostgreSQL: ALTER TABLE ... ADD COLUMN IF NOT EXISTS
        # En SQLite: try ALTER TABLE ... ADD COLUMN
        for col_name, col_type in columns_theses:
            try:
                if dialect_name == 'postgresql':
                    db.session.execute(db.text(f"ALTER TABLE theses ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                else:
                    db.session.execute(db.text(f"ALTER TABLE theses ADD COLUMN {col_name} {col_type};"))
                db.session.commit()
                print(f"  + theses.{col_name} OK")
            except Exception as e:
                db.session.rollback()
                # print(f"  - theses.{col_name}: {e}")

        for col_name, col_type in columns_teachers:
            try:
                if dialect_name == 'postgresql':
                    db.session.execute(db.text(f"ALTER TABLE teachers ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                else:
                    db.session.execute(db.text(f"ALTER TABLE teachers ADD COLUMN {col_name} {col_type};"))
                db.session.commit()
                print(f"  + teachers.{col_name} OK")
            except Exception as e:
                db.session.rollback()

        for col_name, col_type in columns_observations:
            try:
                if dialect_name == 'postgresql':
                    db.session.execute(db.text(f"ALTER TABLE observations ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                else:
                    db.session.execute(db.text(f"ALTER TABLE observations ADD COLUMN {col_name} {col_type};"))
                db.session.commit()
                print(f"  + observations.{col_name} OK")
            except Exception as e:
                db.session.rollback()

        # Crear tabla thesis_meetings si no existe
        try:
            if dialect_name == 'postgresql':
                db.session.execute(db.text("""
                    CREATE TABLE IF NOT EXISTS thesis_meetings (
                        id SERIAL PRIMARY KEY,
                        thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
                        meeting_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        agreement TEXT NOT NULL,
                        advisor_signed BOOLEAN DEFAULT FALSE,
                        student_signed BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE INDEX IF NOT EXISTS idx_thesis_meetings_thesis ON thesis_meetings(thesis_id);
                """))
            else:
                db.session.execute(db.text("""
                    CREATE TABLE IF NOT EXISTS thesis_meetings (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
                        meeting_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        agreement TEXT NOT NULL,
                        advisor_signed BOOLEAN DEFAULT FALSE,
                        student_signed BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                """))
            db.session.commit()
            print("  + tabla thesis_meetings OK")
        except Exception as e:
            db.session.rollback()
            print(f"  - thesis_meetings: {e}")

        print("[MIGRATION] Migración completada con éxito.")

if __name__ == '__main__':
    apply_migration()

