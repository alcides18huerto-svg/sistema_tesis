"""Siembra 5 tesistas en distintas etapas del Flujo Dinámico (idempotente).

Reutiliza las 5 tesis ya existentes en BD (no duplica expedientes):
re-asigna cada tesis a un tesista distinto y fija su etapa:
  1) Proyecto de Tesis  (en_proceso,   0%)
  2) Borrador de Tesis (en_proceso,  33%)
  3) Borrador de Tesis (en_revision, 33%) + observación APA del asesor
  4) Sustentación    (en_proceso,  66%)
  5) Sustentación    (completado, 100%)

Uso:  .\\venv\\Scripts\\python.exe tools\\seed_5_tesistas.py
"""
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app import create_app
from backend.extensions import db
from backend.models.user import User
from backend.models.role import Role
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.document import Document
from backend.models.thesis_stage import ThesisStage, StageObservation, StageEvent, STAGE_DEFS

PASSWORD = "demo12345"
FACULTY = "Facultad de Psicología"
SCHOOL = "Psicología - Posgrado"

# (thesis_id_guia, nombre, apellido, email, codigo, titulo, etapa_objetivo)
PLAN = [
    (18, "Ana", "Torres", "tesista1@unheval.edu.pe", "20260001",
     "Ansiedad y desempeño académico en estudiantes de posgrado", "PROYECTO"),
    (17, "Bruno", "Ramos", "tesista2@unheval.edu.pe", "20260002",
     "Clima laboral y satisfacción en el sector público regional", "BORRADOR"),
    (6, "Carla", "Flores", "tesista3@unheval.edu.pe", "20260003",
     "Estrategias de afrontamiento y bienestar psicológico", "BORRADOR_REVISION"),
    (15, "Diego", "Quispe", "tesista4@unheval.edu.pe", "20260004",
     "Motivación intrínseca y rendimiento en docentes universitarios", "SUSTENTACION"),
    (19, "Elena", "Rojas", "tesista5@unheval.edu.pe", "20260005",
     "Inteligencia emocional y relaciones interpersonales en adolescentes", "COMPLETADO"),
]

DDL = [
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS stage INTEGER DEFAULT 1",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS cut_code VARCHAR(50)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS program_type VARCHAR(100) DEFAULT 'Maestría en Psicología'",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS research_line VARCHAR(150) DEFAULT 'Psicología Clínica y de la Salud'",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS turnitin_percentage FLOAT",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS turnitin_status VARCHAR(50) DEFAULT 'PENDIENTE'",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS turnitin_file_path VARCHAR(255)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS ethics_approved BOOLEAN DEFAULT FALSE",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS ethics_checklist TEXT",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS resolution_number VARCHAR(100)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS resolution_date TIMESTAMP",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_date TIMESTAMP",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_modality VARCHAR(50) DEFAULT 'PRESENCIAL'",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_location VARCHAR(255)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_result VARCHAR(50)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_score FLOAT",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_act_number VARCHAR(100)",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_act_signed BOOLEAN DEFAULT FALSE",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS repository_status VARCHAR(50) DEFAULT 'PENDIENTE'",
    "ALTER TABLE theses ADD COLUMN IF NOT EXISTS repository_url VARCHAR(255)",
    "ALTER TABLE teachers ADD COLUMN IF NOT EXISTS research_line VARCHAR(150) DEFAULT 'Psicología Clínica y de la Salud'",
    "ALTER TABLE teachers ADD COLUMN IF NOT EXISTS max_advising_capacity INTEGER DEFAULT 5",
]


def minimal_pdf(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        with open(path, "wb") as f:
            f.write(b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
                    b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF")


def main():
    app = create_app()
    ctx = app.app_context()
    ctx.push()
    for stmt in DDL:
        db.session.execute(db.text(stmt))
    db.session.execute(db.text(
        """CREATE TABLE IF NOT EXISTS thesis_stages (
            id SERIAL PRIMARY KEY, thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
            code VARCHAR(30) NOT NULL, name VARCHAR(100) NOT NULL, order_index INTEGER NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'pendiente', submitted_at TIMESTAMP,
            completed_at TIMESTAMP, validated_by_user_id INTEGER REFERENCES users(id),
            validated_at TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (thesis_id, order_index), UNIQUE (thesis_id, code))"""))
    db.session.execute(db.text(
        """CREATE TABLE IF NOT EXISTS stage_observations (
            id SERIAL PRIMARY KEY, thesis_stage_id INTEGER NOT NULL REFERENCES thesis_stages(id) ON DELETE CASCADE,
            author_user_id INTEGER NOT NULL REFERENCES users(id), author_role VARCHAR(20) NOT NULL,
            category VARCHAR(30) NOT NULL DEFAULT 'general', content TEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'activa', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"""))
    db.session.execute(db.text(
        """CREATE TABLE IF NOT EXISTS stage_events (
            id SERIAL PRIMARY KEY, thesis_id INTEGER NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
            thesis_stage_id INTEGER REFERENCES thesis_stages(id) ON DELETE SET NULL,
            actor_user_id INTEGER REFERENCES users(id), actor_role VARCHAR(20),
            event_type VARCHAR(50) NOT NULL, description TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"""))
    db.session.execute(db.text(
        "ALTER TABLE documents ADD COLUMN IF NOT EXISTS thesis_stage_id INTEGER REFERENCES thesis_stages(id) ON DELETE SET NULL"))
    db.session.commit()

    role_est = Role.query.filter_by(name="ESTUDIANTE").first()
    advisor = Teacher.query.first()
    uploads = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "uploads", "documents"))

    for thesis_id, first, last, email, code, title, target in PLAN:
        thesis = Thesis.query.get(thesis_id)
        if not thesis:
            print(f"  ! tesis id={thesis_id} no existe, se omite")
            continue
        user = User.query.filter_by(email=email).first()
        if not user:
            user = User(email=email, first_name=first, last_name=last, role_id=role_est.id, is_active=True)
            user.set_password(PASSWORD)
            db.session.add(user)
            db.session.flush()
        student = Student.query.filter_by(user_id=user.id).first()
        if not student:
            student = Student(user_id=user.id, student_code=code, faculty=FACULTY, school=SCHOOL)
            db.session.add(student)
            db.session.flush()
        thesis.student_id = student.id
        thesis.title = title
        thesis.advisor_teacher_id = advisor.id if advisor else thesis.advisor_teacher_id
        thesis.advisor_name = "Docente asesor demo" if advisor else thesis.advisor_name
        thesis.expediente_code = thesis.expediente_code or f"EXP-2026-{str(thesis.id).zfill(3)}"
        thesis.cut_code = thesis.cut_code or f"CUT-2026-{str(thesis.id).zfill(4)}"
        thesis.program_type = "Maestría en Psicología"
        # Limpia etapas previas para dejar el estado sembrado exacto (re-ejecutable)
        for old in list(ThesisStage.query.filter_by(thesis_id=thesis.id).all()):
            for obs in list(old.observations):
                db.session.delete(obs)
            for ev in list(old.events):
                db.session.delete(ev)
            for doc in list(old.documents):
                doc.thesis_stage_id = None
            db.session.delete(old)
        db.session.flush()
        stages = []
        for order, scode, sname, legacy in STAGE_DEFS:
            status = "pendiente"
            if target == "PROYECTO":
                status = "en_proceso" if order == 1 else "pendiente"
            elif target == "BORRADOR":
                status = {1: "completado", 2: "en_proceso", 3: "pendiente"}[order]
            elif target == "BORRADOR_REVISION":
                status = {1: "completado", 2: "en_revision", 3: "pendiente"}[order]
            elif target == "SUSTENTACION":
                status = {1: "completado", 2: "completado", 3: "en_proceso"}[order]
            elif target == "COMPLETADO":
                status = "completado"
            s = ThesisStage(thesis_id=thesis.id, code=scode, name=sname, order_index=order, status=status)
            if status == "completado":
                s.completed_at = datetime.utcnow()
                s.validated_at = datetime.utcnow()
                s.validated_by_user_id = advisor.user_id if advisor else user.id
            if status == "en_revision":
                s.submitted_at = datetime.utcnow()
            thesis.stage = legacy if order == {"PROYECTO": 1, "BORRADOR": 2,
                                               "BORRADOR_REVISION": 2, "SUSTENTACION": 3,
                                               "COMPLETADO": 3}[target] else thesis.stage
            db.session.add(s)
            stages.append(s)
        db.session.flush()
        thesis.stage = {"PROYECTO": 1, "BORRADOR": 3, "BORRADOR_REVISION": 3,
                        "SUSTENTACION": 5, "COMPLETADO": 6}[target]
        thesis.status = {"PROYECTO": "REGISTRADO", "BORRADOR": "EN_REVISION",
                         "BORRADOR_REVISION": "EN_REVISION", "SUSTENTACION": "APROBADO",
                         "COMPLETADO": "SUSTENTADO"}[target]
        if target == "COMPLETADO":
            thesis.defense_result = "UNANIMIDAD"
            thesis.defense_score = 18.5
            thesis.repository_status = "DEPOSITADO"
        # Documento PDF demo en la etapa activa (salvo Proyecto inicial)
        active = next((s for s in stages if s.status in ("en_proceso", "en_revision")), stages[0])
        if target != "PROYECTO":
            fname = f"demo_tesis_{thesis.id}_{active.code}.pdf"
            minimal_pdf(os.path.join(uploads, fname))
            if not Document.query.filter_by(thesis_id=thesis.id, thesis_stage_id=active.id).first():
                db.session.add(Document(thesis_id=thesis.id, thesis_stage_id=active.id,
                                        name=f"{active.name}.pdf", type="PDF_TESIS", file_path=fname))
        # Observación del asesor en el borrador en revisión
        if target == "BORRADOR_REVISION" and advisor:
            db.session.add(StageObservation(
                thesis_stage_id=active.id, author_user_id=advisor.user_id, author_role="DOCENTE",
                category="apa",
                content="Corregir normas APA 7 en las referencias y justificar la metodología (§3.2)."))
        db.session.add(StageEvent(thesis_id=thesis.id, thesis_stage_id=active.id, actor_user_id=user.id,
                                  actor_role="ESTUDIANTE", event_type="seed_demo",
                                  description=f"Demo: {first} {last} sembrado en etapa '{active.name}' ({active.status})"))
        db.session.commit()
        print(f"  OK tesis {thesis.id} -> {first} {last} ({email}) | etapa={active.name} estado={active.status}")
    print("Listo. Login de cada tesista: su email / demo12345")


if __name__ == "__main__":
    main()
