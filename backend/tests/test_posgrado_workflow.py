"""
Pruebas unitarias para el flujo de Posgrado en Psicología (UNHEVAL).
Valida las 6 etapas y los endpoints de las 6 pestañas funcionales.
"""
import pytest
import json
import _testconfig  # noqa: E402,F401 (fuerza SQLite)
from backend.app import create_app
from backend.extensions import db
from backend.models.role import Role
from backend.models.user import User
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.observation import Observation
from backend.models.thesis_meeting import ThesisMeeting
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
        sec = User(email="sec@unheval.edu.pe", password_hash="hash", first_name="Secretaria", last_name="Psicologia", role_id=roles['SECRETARIA'].id)
        doc1 = User(email="doc1@unheval.edu.pe", password_hash="hash", first_name="Docente", last_name="Clinico", role_id=roles['JURADO'].id)
        doc2 = User(email="doc2@unheval.edu.pe", password_hash="hash", first_name="Docente", last_name="Educativo", role_id=roles['JURADO'].id)
        est = User(email="est@unheval.edu.pe", password_hash="hash", first_name="Tesista", last_name="Maestria", role_id=roles['TESISTA'].id)

        db.session.add_all([admin, sec, doc1, doc2, est])
        db.session.commit()

        # Docentes y estudiante
        teacher1 = Teacher(user_id=doc1.id, teacher_code="DOC001", department="Psicología Clínica", category="PRINCIPAL", research_line="Psicología Clínica y de la Salud")
        teacher2 = Teacher(user_id=doc2.id, teacher_code="DOC002", department="Psicología Educativa", category="AUXILIAR", research_line="Psicología Educativa y Desarrollo Humano")
        student = Student(user_id=est.id, student_code="EST2026", faculty="Psicología", school="Posgrado en Psicología")

        db.session.add_all([teacher1, teacher2, student])
        db.session.commit()

        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def _get_token(app, user_email):
    with app.app_context():
        user = User.query.filter_by(email=user_email).first()
        return create_access_token(identity=str(user.id), additional_claims={"role": user.role.name})


def test_posgrado_thesis_creation_and_cut(app, client):
    """Etapa 1 / Pestaña 1: Creación de expediente con CUT y selección de línea de Psicología."""
    token = _get_token(app, "sec@unheval.edu.pe")
    res = client.post('/api/theses/', json={
        "title": "Eficacia de la Terapia Cognitivo-Conductual en Estrés Laboral",
        "student_code": "EST2026",
        "program_type": "Maestría en Psicología",
        "research_line": "Psicología Clínica y de la Salud",
        "stage": 1
    }, headers={"Authorization": f"Bearer {token}"})

    assert res.status_code == 201
    data = res.get_json()
    assert data["id"] is not None

    with app.app_context():
        thesis = Thesis.query.get(data["id"])
        assert thesis.cut_code is not None
        assert thesis.cut_code.startswith("CUT-")
        assert thesis.program_type == "Maestría en Psicología"
        assert thesis.research_line == "Psicología Clínica y de la Salud"
        assert thesis.stage == 1


def test_teachers_matrix(app, client):
    """Pestaña 2: Matriz de docentes por línea de investigación y carga de tutorías."""
    token = _get_token(app, "sec@unheval.edu.pe")
    res = client.get('/api/theses/teachers-matrix', headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    matrix = res.get_json()
    assert len(matrix) >= 2
    lines = [m["research_line"] for m in matrix]
    assert "Psicología Clínica y de la Salud" in lines
    assert all("availability_status" in m for m in matrix)


def test_turnitin_and_ethics(app, client):
    """Etapa 4 / Pestaña 4: Control Turnitin y check-list de ética psicológica."""
    token = _get_token(app, "sec@unheval.edu.pe")
    with app.app_context():
        student = Student.query.first()
        thesis = Thesis(
            title="Apego y Regulación Emocional en Adolescentes",
            student_id=student.id,
            stage=4,
            status="APROBADO"
        )
        db.session.add(thesis)
        db.session.commit()
        t_id = thesis.id

    # Test Turnitin aceptable <= 20%
    res1 = client.post(f'/api/theses/{t_id}/turnitin', json={
        "percentage": 14.5,
        "file_path": "reporte_turnitin.pdf"
    }, headers={"Authorization": f"Bearer {token}"})
    assert res1.status_code == 200
    assert res1.get_json()["status"] == "APROBADO"

    # Test Turnitin observado > 20%
    res2 = client.post(f'/api/theses/{t_id}/turnitin', json={
        "percentage": 26.0
    }, headers={"Authorization": f"Bearer {token}"})
    assert res2.status_code == 200
    assert res2.get_json()["status"] == "OBSERVADO"

    # Test Check-list de ética
    res_eth = client.post(f'/api/theses/{t_id}/ethics', json={
        "approved": True,
        "checklist": {
            "consentimiento_informado": True,
            "proteccion_datos_pacientes": True,
            "dictamen_comite_etica": True
        }
    }, headers={"Authorization": f"Bearer {token}"})
    assert res_eth.status_code == 200
    assert res_eth.get_json()["ethics_approved"] is True


def test_meetings_bitacora(app, client):
    """Pestaña 4: Bitácora de reuniones Asesor-Tesista con acuerdos y firma."""
    token_doc = _get_token(app, "doc1@unheval.edu.pe")
    with app.app_context():
        student = Student.query.first()
        advisor = Teacher.query.filter_by(teacher_code="DOC001").first()
        thesis = Thesis(title="Tesis de Prueba Bitacora", student_id=student.id,
                        advisor_teacher_id=advisor.id)
        db.session.add(thesis)
        db.session.commit()
        t_id = thesis.id

    # Crear reunión
    res = client.post(f'/api/theses/{t_id}/meetings', json={
        "agreement": "Revisión de instrumentos psicométricos y muestra piloto",
        "meeting_date": "2026-11-05 10:00"
    }, headers={"Authorization": f"Bearer {token_doc}"})
    assert res.status_code == 201
    m_data = res.get_json()["meeting"]
    assert m_data["agreement"] == "Revisión de instrumentos psicométricos y muestra piloto"
    assert m_data["advisor_signed"] is True

    # Firmar por estudiante
    token_est = _get_token(app, "est@unheval.edu.pe")
    res_sign = client.post(f'/api/theses/{t_id}/meetings/{m_data["id"]}/sign', headers={"Authorization": f"Bearer {token_est}"})
    assert res_sign.status_code == 200
    assert res_sign.get_json()["meeting"]["student_signed"] is True


def test_defense_and_act(app, client):
    """Etapa 5 / Pestaña 5: Programación de sustentación y firma del Acta."""
    token = _get_token(app, "sec@unheval.edu.pe")
    with app.app_context():
        student = Student.query.first()
        thesis = Thesis(title="Tesis para Sustentacion", student_id=student.id, status="APROBADO", stage=4)
        db.session.add(thesis)
        db.session.commit()
        t_id = thesis.id

    # Programar sustentación
    res_sch = client.post(f'/api/theses/{t_id}/schedule-defense', json={
        "defense_date": "2026-12-15 11:00",
        "modality": "VIRTUAL_ZOOM",
        "location": "https://unheval.zoom.us/j/987654321"
    }, headers={"Authorization": f"Bearer {token}"})
    assert res_sch.status_code == 200
    assert res_sch.get_json()["modality"] == "VIRTUAL_ZOOM"

    # Deliberación y Acta de Grado
    res_act = client.post(f'/api/theses/{t_id}/defense-act', json={
        "result": "UNANIMIDAD",
        "score": 18.5
    }, headers={"Authorization": f"Bearer {token}"})
    assert res_act.status_code == 200
    assert res_act.get_json()["status"] == "SUSTENTADO"
    assert res_act.get_json()["result"] == "UNANIMIDAD"
    assert res_act.get_json()["score"] == 18.5


def test_schedule_defense_requires_approved_thesis(app, client):
    token = _get_token(app, "sec@unheval.edu.pe")
    with app.app_context():
        student = Student.query.first()
        thesis = Thesis(title="Tesis aún en revisión", student_id=student.id,
                        status="EN_REVISION", stage=1)
        db.session.add(thesis)
        db.session.commit()
        thesis_id = thesis.id

    response = client.post(
        f'/api/theses/{thesis_id}/schedule-defense',
        json={"defense_date": "2026-12-15 11:00"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 409
    assert response.get_json()["status"] == "EN_REVISION"
    with app.app_context():
        thesis = db.session.get(Thesis, thesis_id)
        assert thesis.stage == 1
        assert thesis.defense_date is None


def _approved_thesis(app, title="Tesis para Acta"):
    with app.app_context():
        student = Student.query.first()
        thesis = Thesis(title=title, student_id=student.id, status="APROBADO", stage=5)
        db.session.add(thesis)
        db.session.commit()
        return thesis.id


def test_institutional_routes_reject_students_and_teachers(app, client):
    """Un tesista o docente no puede mover etapa, programar ni firmar actas."""
    t_id = _approved_thesis(app)
    for email in ("est@unheval.edu.pe", "doc2@unheval.edu.pe"):
        h = {"Authorization": f"Bearer {_get_token(app, email)}"}
        assert client.put(f'/api/theses/{t_id}/stage', json={"stage": 6}, headers=h).status_code == 403
        assert client.post(f'/api/theses/{t_id}/turnitin', json={"percentage": 5}, headers=h).status_code == 403
        assert client.post(f'/api/theses/{t_id}/ethics', json={"approved": True}, headers=h).status_code == 403
        assert client.post(f'/api/theses/{t_id}/schedule-defense',
                           json={"defense_date": "2026-12-15"}, headers=h).status_code == 403
        assert client.post(f'/api/theses/{t_id}/defense-act',
                           json={"result": "UNANIMIDAD", "score": 18}, headers=h).status_code == 403
        assert client.post(f'/api/theses/{t_id}/repository', json={}, headers=h).status_code == 403
    with app.app_context():
        assert db.session.get(Thesis, t_id).status == "APROBADO"


def test_meetings_and_resolution_block_unrelated_users(app, client):
    """Un docente ajeno al expediente no puede leer ni escribir su bitácora."""
    t_id = _approved_thesis(app)
    h = {"Authorization": f"Bearer {_get_token(app, 'doc2@unheval.edu.pe')}"}
    assert client.get(f'/api/theses/{t_id}/meetings', headers=h).status_code == 403
    assert client.post(f'/api/theses/{t_id}/meetings', json={"agreement": "x"}, headers=h).status_code == 403
    assert client.get(f'/api/theses/{t_id}/resolution', headers=h).status_code == 403


def test_defense_act_enforces_minimum_score(app, client):
    """Nota mínima aprobatoria 14 y coherencia entre resultado y nota."""
    h = {"Authorization": f"Bearer {_get_token(app, 'sec@unheval.edu.pe')}"}
    t_id = _approved_thesis(app)
    url = f'/api/theses/{t_id}/defense-act'
    assert client.post(url, json={"result": "UNANIMIDAD", "score": 13.9}, headers=h).status_code == 400
    assert client.post(url, json={"result": "MAYORIA"}, headers=h).status_code == 400
    assert client.post(url, json={"result": "UNANIMIDAD", "score": 25}, headers=h).status_code == 400
    assert client.post(url, json={"result": "UNANIMIDAD", "score": "abc"}, headers=h).status_code == 400
    assert client.post(url, json={"result": "DESAPROBADO", "score": 15}, headers=h).status_code == 400
    ok = client.post(url, json={"result": "MAYORIA", "score": 14}, headers=h)
    assert ok.status_code == 200 and ok.get_json()["status"] == "SUSTENTADO"


def test_defense_act_requires_approved_status_and_failed_defense_stays_open(app, client):
    h = {"Authorization": f"Bearer {_get_token(app, 'sec@unheval.edu.pe')}"}
    with app.app_context():
        student = Student.query.first()
        thesis = Thesis(title="Aun en revision", student_id=student.id, status="EN_REVISION")
        db.session.add(thesis)
        db.session.commit()
        pending_id = thesis.id
    res = client.post(f'/api/theses/{pending_id}/defense-act',
                      json={"result": "UNANIMIDAD", "score": 16}, headers=h)
    assert res.status_code == 409

    t_id = _approved_thesis(app, "Desaprobada")
    res = client.post(f'/api/theses/{t_id}/defense-act',
                      json={"result": "DESAPROBADO", "score": 10}, headers=h)
    assert res.status_code == 200 and res.get_json()["status"] == "APROBADO"


def test_posgrado_reports_and_markdown_export(app, client):
    """Etapa 6 / Pestaña 6: Métricas y exportación a Markdown (.md) idéntica al manual."""
    token = _get_token(app, "admin@unheval.edu.pe")
    with app.app_context():
        student = Student.query.first()
        t1 = Thesis(title="Tesis 1 Posgrado", student_id=student.id, stage=1, research_line="Psicología Clínica y de la Salud")
        t2 = Thesis(title="Tesis 2 Posgrado", student_id=student.id, stage=5, status="APROBADO", research_line="Neurociencias y Psicología Cognitiva")
        db.session.add_all([t1, t2])
        db.session.commit()

    # JSON KPIs
    res_kpi = client.get('/api/reports/posgrado-kpis', headers={"Authorization": f"Bearer {token}"})
    assert res_kpi.status_code == 200
    kpis = res_kpi.get_json()
    assert "total_active" in kpis
    assert "lines_percent" in kpis
    assert "stages" in kpis

    # Markdown Export
    res_md = client.get('/api/reports/posgrado-markdown', headers={"Authorization": f"Bearer {token}"})
    assert res_md.status_code == 200
    assert res_md.mimetype == "text/markdown"
    md_text = res_md.get_data(as_text=True)

    # Verificar que el contenido contiene los títulos exactos de la Sección 4
    assert "# Reporte de Estado del Sistema de Gestión de Tesis - Posgrado Psicología" in md_text
    assert "## 1. Resumen Ejecutivo" in md_text
    assert "## 2. Desglose por Etapas de Proceso" in md_text
    assert "## 3. Alertas y Cuellos de Botella" in md_text
    assert "## 4. Distribución por Líneas de Investigación en Psicología" in md_text
    assert "Psicología Clínica y de la Salud" in md_text

