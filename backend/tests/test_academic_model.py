"""Pruebas unitarias para la FASE 1: Configuración del modelo académico Posgrado UNHEVAL (M2.1 y M2.2)."""
import pytest
import os
import sys

# Insert test config
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402

from backend.app import create_app
from backend.extensions import db
from backend.models.role import Role
from backend.models.user import User
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.jury import Jury
from backend.utils import academic_config
from backend.utils.constants import (
    ACADEMIC_LINE_M2_1,
    ACADEMIC_LINE_M2_2,
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
    JURY_ROLE_ACCESITARIO,
)
from flask_jwt_extended import create_access_token


@pytest.fixture
def app():
    app = create_app()
    app.config.update({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
    })
    with app.app_context():
        db.create_all()
        # Sembrar roles
        roles = {}
        for r_name in ['ADMINISTRADOR', 'SECRETARIA', 'JURADO', 'TESISTA']:
            role = Role(name=r_name)
            db.session.add(role)
            roles[r_name] = role
        db.session.commit()

        # Sembrar usuarios
        admin = User(email="admin@unheval.edu.pe", password_hash="hash", first_name="Admin", last_name="Posgrado", role_id=roles['ADMINISTRADOR'].id)
        sec = User(email="sec@unheval.edu.pe", password_hash="hash", first_name="Secretaria", last_name="Posgrado", role_id=roles['SECRETARIA'].id)
        doc1 = User(email="doc1@unheval.edu.pe", password_hash="hash", first_name="Doc1", last_name="Pres", role_id=roles['JURADO'].id)
        doc2 = User(email="doc2@unheval.edu.pe", password_hash="hash", first_name="Doc2", last_name="Sec", role_id=roles['JURADO'].id)
        doc3 = User(email="doc3@unheval.edu.pe", password_hash="hash", first_name="Doc3", last_name="Voc", role_id=roles['JURADO'].id)
        doc4 = User(email="doc4@unheval.edu.pe", password_hash="hash", first_name="Doc4", last_name="Acc", role_id=roles['JURADO'].id)
        doc5 = User(email="doc5@unheval.edu.pe", password_hash="hash", first_name="Doc5", last_name="Acc", role_id=roles['JURADO'].id)
        est1 = User(email="est1@unheval.edu.pe", password_hash="hash", first_name="Tesista", last_name="Maestria", role_id=roles['TESISTA'].id)
        est2 = User(email="est2@unheval.edu.pe", password_hash="hash", first_name="Tesista", last_name="Esp", role_id=roles['TESISTA'].id)

        db.session.add_all([admin, sec, doc1, doc2, doc3, doc4, doc5, est1, est2])
        db.session.commit()

        # Teachers y students
        t1 = Teacher(user_id=doc1.id, teacher_code="DOC001", department="Posgrado", category="PRINCIPAL")
        t2 = Teacher(user_id=doc2.id, teacher_code="DOC002", department="Posgrado", category="PRINCIPAL")
        t3 = Teacher(user_id=doc3.id, teacher_code="DOC003", department="Posgrado", category="PRINCIPAL")
        t4 = Teacher(user_id=doc4.id, teacher_code="DOC004", department="Posgrado", category="AUXILIAR")
        t5 = Teacher(user_id=doc5.id, teacher_code="DOC005", department="Posgrado", category="AUDITOR")
        s1 = Student(user_id=est1.id, student_code="MAE2026", faculty="Posgrado", school="Maestría")
        s2 = Student(user_id=est2.id, student_code="ESP2026", faculty="Posgrado", school="Segunda Especialidad")

        db.session.add_all([t1, t2, t3, t4, t5, s1, s2])
        db.session.commit()

        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def _token(app, email):
    with app.app_context():
        user = User.query.filter_by(email=email).first()
        return create_access_token(identity=str(user.id), additional_claims={"role": user.role.name})


# ── Pruebas Unitarias del Catálogo Académico M2.1 y M2.2 ────────────────────

def test_academic_config_lines():
    """Valida la configuración de las dos líneas académicas de Posgrado."""
    assert academic_config.LINE_M21 == 'M2.1'
    assert academic_config.LINE_M22 == 'M2.2'
    assert academic_config.line_label('M2.1') == 'Maestrías y Doctorados'
    assert academic_config.line_label('M2.2') == 'Segunda Especialidad Profesional'


def test_program_normalization():
    """Valida la normalización de programas a su respectiva línea."""
    assert academic_config.normalize_program('Maestría en Psicología') == 'M2.1'
    assert academic_config.normalize_program('Doctorado en Educación') == 'M2.1'
    assert academic_config.normalize_program('Segunda Especialidad Profesional en Psicología Clínica') == 'M2.2'
    assert academic_config.normalize_program('Segunda Especialidad en Neuropsicología') == 'M2.2'


def test_subprocesses_count_and_codes():
    """Valida que cada línea contemple exactamente 6 subprocesos con sus códigos oficiales SGC."""
    subs_m21 = academic_config.subprocesses('M2.1')
    subs_m22 = academic_config.subprocesses('M2.2')

    assert len(subs_m21) == 6
    assert len(subs_m22) == 6

    # M2.1: M2.1.5.1 a M2.1.5.6
    codes_m21 = [s['code'] for s in subs_m21]
    assert codes_m21 == ['M2.1.5.1', 'M2.1.5.2', 'M2.1.5.3', 'M2.1.5.4', 'M2.1.5.5', 'M2.1.5.6']

    # M2.2: M2.2.5.1 a M2.2.5.6
    codes_m22 = [s['code'] for s in subs_m22]
    assert codes_m22 == ['M2.2.5.1', 'M2.2.5.2', 'M2.2.5.3', 'M2.2.5.4', 'M2.2.5.5', 'M2.2.5.6']


def test_deliverable_denominations():
    """Valida las denominaciones de entregables según la línea académica."""
    # M2.1: Proyecto de Tesis / Borrador de Tesis / Tesis
    assert academic_config.deliverable_name('M2.1', 'proyecto') == 'Proyecto de Tesis'
    assert academic_config.deliverable_name('M2.1', 'borrador') == 'Borrador de Tesis'
    assert academic_config.deliverable_name('M2.1', 'sustentacion') == 'Tesis'

    # M2.2: Trabajo Académico o Proyecto de Tesis / Informe Final / Trabajo Académico
    assert academic_config.deliverable_name('M2.2', 'proyecto') == 'Trabajo Académico o Proyecto de Tesis'
    assert academic_config.deliverable_name('M2.2', 'borrador') == 'Informe Final del Trabajo Académico'
    assert academic_config.deliverable_name('M2.2', 'sustentacion') == 'Trabajo Académico'


def test_result_labels():
    """Valida los resultados de grado o título a otorgar en la etapa 6."""
    assert academic_config.result_label('Segunda Especialidad Profesional en Psicología') == 'TÍTULO DE SEGUNDA ESPECIALIDAD PROFESIONAL'
    assert academic_config.result_label('Doctorado en Psicología') == 'GRADO ACADÉMICO DE DOCTOR'
    assert academic_config.result_label('Maestría en Psicología') == 'GRADO ACADÉMICO DE MAESTRO'


# ── Pruebas de Endpoints y Persistencia en BD ───────────────────────────────

def test_api_academic_config_endpoint(app, client):
    """Valida el endpoint GET /api/theses/academic-config."""
    res = client.get('/api/theses/academic-config')
    assert res.status_code == 200
    data = res.get_json()
    assert 'M2.1' in data
    assert 'M2.2' in data
    assert len(data['M2.1']['subprocesses']) == 6
    assert len(data['M2.2']['subprocesses']) == 6


def test_thesis_creation_with_academic_lines(app, client):
    """Valida la creación de expedientes M2.1 y M2.2 con sus metadatos normativos."""
    token = _token(app, "sec@unheval.edu.pe")

    # 1. Crear expediente M2.1 (Maestría)
    res1 = client.post('/api/theses/', json={
        "title": "Evaluación del Apego en Adultos",
        "student_code": "MAE2026",
        "academic_line": "M2.1",
        "program_type": "Maestría en Psicología",
    }, headers={"Authorization": f"Bearer {token}"})
    assert res1.status_code == 201
    d1 = res1.get_json()
    assert d1["id"] is not None

    with app.app_context():
        t1 = Thesis.query.get(d1["id"])
        assert t1.academic_line == "M2.1"
        assert t1.get_academic_line() == "M2.1"
        assert t1.get_deliverable_name("proyecto") == "Proyecto de Tesis"
        assert t1.get_award_name() == "GRADO ACADÉMICO DE MAESTRO"

    # 2. Crear expediente M2.2 (Segunda Especialidad)
    res2 = client.post('/api/theses/', json={
        "title": "Intervención Neuropsicológica en Trauma",
        "student_code": "ESP2026",
        "academic_line": "M2.2",
        "program_type": "Segunda Especialidad Profesional en Neuropsicología",
    }, headers={"Authorization": f"Bearer {token}"})
    assert res2.status_code == 201
    d2 = res2.get_json()
    assert d2["id"] is not None

    with app.app_context():
        t2 = Thesis.query.get(d2["id"])
        assert t2.academic_line == "M2.2"
        assert t2.get_academic_line() == "M2.2"
        assert t2.get_deliverable_name("proyecto") == "Trabajo Académico o Proyecto de Tesis"
        assert t2.get_deliverable_name("borrador") == "Informe Final del Trabajo Académico"
        assert t2.get_award_name() == "TÍTULO DE SEGUNDA ESPECIALIDAD PROFESIONAL"


def test_posgrado_jury_assignment_titulars_and_accesitarios(app, client):
    """Valida 3 titulares y los dos accesitarios numerados en reserva."""
    token = _token(app, "sec@unheval.edu.pe")

    with app.app_context():
        student = Student.query.filter_by(student_code="MAE2026").first()
        thesis = Thesis(
            title="Tesis de Prueba Posgrado",
            student_id=student.id,
            academic_line="M2.1",
            program_type="Maestría en Psicología",
            status="REGISTRADO"
        )
        db.session.add(thesis)
        db.session.flush()

        from backend.models.document import Document
        doc = Document(
            thesis_id=thesis.id,
            name="Proyecto_Tesis.pdf",
            type="PDF_TESIS",
            file_path="uploads/Proyecto_Tesis.pdf"
        )
        db.session.add(doc)
        db.session.commit()
        thesis_id = thesis.id
        t1, t2, t3, t4, t5 = [t.id for t in Teacher.query.all()]

    # Asignación correcta: Presidente, Secretario, Vocal y ambos accesitarios.
    juries = [
        {"teacher_id": t1, "role": JURY_ROLE_PRESIDENTE},
        {"teacher_id": t2, "role": JURY_ROLE_SECRETARIO},
        {"teacher_id": t3, "role": JURY_ROLE_VOCAL},
        {"teacher_id": t4, "role": "ACCESITARIO_1"},
        {"teacher_id": t5, "role": "ACCESITARIO_2"},
    ]

    res = client.post(f'/api/theses/{thesis_id}/assign-jury', json={
        "juries": juries
    }, headers={"Authorization": f"Bearer {token}"})

    assert res.status_code == 200
    assert res.get_json()["count"] == 5

    with app.app_context():
        t = Thesis.query.get(thesis_id)
        assert len(t.juries) == 5
        roles = {j.role for j in t.juries}
        assert roles == {JURY_ROLE_PRESIDENTE, JURY_ROLE_SECRETARIO, JURY_ROLE_VOCAL, JURY_ROLE_ACCESITARIO}
        reserves = sorted(
            (j.reserve_slot, j.status)
            for j in t.juries
            if j.role == JURY_ROLE_ACCESITARIO
        )
        assert reserves == [(1, "EN_RESERVA"), (2, "EN_RESERVA")]
