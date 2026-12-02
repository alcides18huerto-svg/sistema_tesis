"""Pruebas del flujo de pasos: Proyecto → Borrador → Sustentación → Cierre."""
from datetime import datetime, timedelta
import pytest
import _testconfig  # noqa: E402,F401 (fuerza SQLite)
from backend.app import create_app
from backend.extensions import db
from backend.models.role import Role
from backend.models.user import User
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.jury import Jury
from backend.models.document import Document
from backend.models.evaluation import Evaluation
from backend.models.notification import Notification
from backend.models.thesis_stage import ThesisStage, StageEvent, StageObservation
from backend.models.stage_step import StageStep
from backend.services.evaluation_service import EvaluationService
from backend.services.stage_flow_service import StageFlowService
from flask_jwt_extended import create_access_token

JURY_ROLES = ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO', 'ACCESITARIO']


@pytest.fixture
def app():
    app = create_app()
    app.config.update({"TESTING": True, "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"})
    with app.app_context():
        db.create_all()
        roles = {}
        for name in ['ADMINISTRADOR', 'SECRETARIA', 'DOCENTE', 'TESISTA']:
            roles[name] = Role(name=name)
            db.session.add(roles[name])
        db.session.commit()

        def user(email, role):
            u = User(email=email, password_hash="hash", first_name="N", last_name=email.split('@')[0],
                     role_id=roles[role].id)
            db.session.add(u)
            db.session.commit()
            return u

        user("admin@unheval.edu.pe", 'ADMINISTRADOR')
        user("sec@unheval.edu.pe", 'SECRETARIA')
        est = user("est@unheval.edu.pe", 'TESISTA')
        other = user("otro@unheval.edu.pe", 'TESISTA')
        db.session.add(Student(user_id=est.id, student_code="E1", faculty="F", school="S"))
        db.session.add(Student(user_id=other.id, student_code="E2", faculty="F", school="S"))
        for i in range(1, 7):  # 5 del jurado + 1 docente ajeno
            u = user(f"doc{i}@unheval.edu.pe", 'DOCENTE')
            db.session.add(Teacher(user_id=u.id, teacher_code=f"D{i}", department="Dep"))
        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def _h(app, email):
    with app.app_context():
        u = User.query.filter_by(email=email).first()
        token = create_access_token(identity=str(u.id), additional_claims={"role": u.role.name})
    return {"Authorization": f"Bearer {token}"}


def _new_thesis(app, with_jury=True):
    with app.app_context():
        student = Student.query.filter_by(student_code="E1").first()
        t = Thesis(title="Tesis de prueba", student_id=student.id, status="REGISTRADO")
        db.session.add(t)
        db.session.commit()
        if with_jury:
            for i, role in enumerate(JURY_ROLES, start=1):
                teacher = Teacher.query.filter_by(teacher_code=f"D{i}").first()
                is_reserve = role == 'ACCESITARIO'
                db.session.add(Jury(
                    thesis_id=t.id,
                    teacher_id=teacher.id,
                    role=role,
                    status='EN_RESERVA' if is_reserve else 'ASIGNADO',
                    reserve_slot=(i - 3) if is_reserve else None,
                ))
            db.session.commit()
        return t.id


def _add_document(app, t_id, stage_code=None, doc_type='PDF_TESIS'):
    with app.app_context():
        stage = ThesisStage.query.filter_by(thesis_id=t_id, code=stage_code).first() if stage_code else None
        db.session.add(Document(thesis_id=t_id, name="doc.pdf", type=doc_type, file_path="x.pdf",
                                thesis_stage_id=stage.id if stage else None))
        db.session.commit()


def _complete(client, app, email, t_id, stage, step, **body):
    return client.post(f'/api/stages/thesis/{t_id}/workflow/{stage}/{step}/complete',
                       json=body, headers=_h(app, email))


def _set(app, t_id, **fields):
    with app.app_context():
        t = db.session.get(Thesis, t_id)
        for k, v in fields.items():
            setattr(t, k, v)
        db.session.commit()


EST, SEC, JUR = "est@unheval.edu.pe", "sec@unheval.edu.pe", "doc1@unheval.edu.pe"


def _prepare_three_votes(app, t_id, statuses):
    with app.app_context():
        thesis = db.session.get(Thesis, t_id)
        thesis.status = 'EN_REVISION'
        thesis.current_stage = 'PROYECTO'
        stages = StageFlowService.ensure_stages(thesis)
        stages[0].status = 'en_revision'
        stages[0].submitted_at = datetime.utcnow()
        due = datetime.utcnow() + timedelta(days=15)
        juries = EvaluationService.voting_juries(t_id)
        for jury, status in zip(juries, statuses):
            db.session.add(Evaluation(
                jury_id=jury.id,
                eval_stage='PROYECTO',
                status=status,
                due_date=due,
                completed_date=datetime.utcnow(),
            ))
        db.session.commit()


def test_voting_juries_uses_active_accesitario_replacement(app):
    t_id = _new_thesis(app)
    with app.app_context():
        president = Jury.query.filter_by(
            thesis_id=t_id, role='PRESIDENTE').one()
        replacement = Jury.query.filter_by(
            thesis_id=t_id, role='ACCESITARIO', reserve_slot=1).one()
        president.status = 'INCUMPLIDO'
        replacement.role = 'ACCESITARIO'
        replacement.status = 'ASIGNADO'
        replacement.replaces_jury_id = president.id
        replacement.substituted_role = 'PRESIDENTE'
        replacement.activated_at = datetime.utcnow()
        db.session.commit()

        voters = EvaluationService.voting_juries(t_id)
        by_role = {jury.effective_role: jury for jury in voters}

        assert len(voters) == 3
        assert by_role['PRESIDENTE'].id == replacement.id
        assert president.id not in {jury.id for jury in voters}


def test_three_approvals_automatically_open_next_stage(app):
    t_id = _new_thesis(app)
    _prepare_three_votes(app, t_id, ['APROBADO', 'APROBADO', 'APROBADO'])
    with app.app_context():
        thesis = db.session.get(Thesis, t_id)
        outcome = EvaluationService._advance_thesis_stage(
            thesis, 'PROYECTO', 'APROBADO')
        db.session.commit()
        assert outcome == 'approved'
        assert ThesisStage.query.filter_by(
            thesis_id=t_id, code='PROYECTO').one().status == 'completado'
        assert ThesisStage.query.filter_by(
            thesis_id=t_id, code='BORRADOR').one().status == 'en_proceso'


def test_three_votes_with_one_observation_wait_for_secretaria(app):
    t_id = _new_thesis(app)
    _prepare_three_votes(app, t_id, ['APROBADO', 'OBSERVADO', 'APROBADO'])
    with app.app_context():
        thesis = db.session.get(Thesis, t_id)
        outcome = EvaluationService._advance_thesis_stage(
            thesis, 'PROYECTO', 'APROBADO')
        db.session.commit()
        stage = ThesisStage.query.filter_by(
            thesis_id=t_id, code='PROYECTO').one()
        assert outcome == 'secretaria'
        assert stage.status == 'observado_secretaria'


def test_pending_jurors_receive_reminder_without_notifying_completed_jury(app):
    t_id = _new_thesis(app)
    _prepare_three_votes(app, t_id, ['APROBADO', 'PENDIENTE', 'PENDIENTE'])
    with app.app_context():
        Notification.query.delete()
        db.session.commit()
        thesis = db.session.get(Thesis, t_id)
        assert EvaluationService._advance_thesis_stage(thesis, 'PROYECTO', 'APROBADO') == 'pending'

        completed_user = User.query.filter_by(email='doc1@unheval.edu.pe').one()
        pending_users = User.query.filter(
            User.email.in_(['doc2@unheval.edu.pe', 'doc3@unheval.edu.pe'])
        ).all()
        notified_ids = {
            notification.user_id
            for notification in Notification.query.filter(
                Notification.message.contains('Evaluación pendiente')
            ).all()
        }
        assert completed_user.id not in notified_ids
        assert {user.id for user in pending_users}.issubset(notified_ids)


def test_workflow_starts_at_project_presentation(app, client):
    t_id = _new_thesis(app)
    data = client.get(f'/api/stages/thesis/{t_id}/workflow', headers=_h(app, EST)).get_json()
    assert [s['code'] for s in data['stages']] == ['PROYECTO', 'BORRADOR', 'SUSTENTACION', 'CIERRE']
    assert [x['step_code'] for x in data['stages'][0]['steps']] == [
        'PRESENTACION', 'SECRETARIA', 'JURADO', 'DECISION', 'RESOLUCION']
    assert [x['step_code'] for x in data['stages'][1]['steps']] == [
        'PRESENTACION', 'VALIDACION', 'JURADO', 'DECISION', 'SIMILITUD']
    assert [x['step_code'] for x in data['stages'][2]['steps']] == [
        'SOLICITUD', 'PROGRAMACION', 'RESOLUCION', 'ACTO_PUBLICO', 'CALIFICACION', 'ACTA']
    assert [x['step_code'] for x in data['stages'][3]['steps']] == ['DOCUMENTACION_FINAL', 'REPOSITORIO']
    assert data['current_stage'] == 'PROYECTO'
    assert data['current_step']['step_code'] == 'PRESENTACION'
    assert data['progress_percent'] == 0


@pytest.mark.parametrize(
    ("legacy_stage", "thesis_status"),
    [(3, "EN_REVISION"), (2, "APROBADO")],
)
def test_legacy_approved_project_opens_draft_stage(app, client, legacy_stage, thesis_status):
    t_id = _new_thesis(app)
    _set(app, t_id, stage=legacy_stage, status=thesis_status)

    response = client.get('/api/stages/my/flow', headers=_h(app, EST))

    assert response.status_code == 200
    stages = response.get_json()["stages"]
    assert stages[0]["status"] == "completado"
    assert stages[1]["status"] == "en_proceso"


def test_existing_legacy_flow_repairs_project_stage_status(app, client):
    t_id = _new_thesis(app)
    _set(app, t_id, stage=3)
    client.get('/api/stages/my/flow', headers=_h(app, EST))

    with app.app_context():
        project = ThesisStage.query.filter_by(thesis_id=t_id, order_index=1).one()
        project.status = "en_proceso"
        db.session.commit()

    response = client.get('/api/stages/my/flow', headers=_h(app, EST))

    assert response.status_code == 200
    stages = response.get_json()["stages"]
    assert stages[0]["status"] == "completado"
    assert stages[1]["status"] == "en_proceso"


def test_steps_cannot_be_skipped_and_roles_are_enforced(app, client):
    t_id = _new_thesis(app)
    # Secretaría no puede saltarse la presentación del tesista.
    assert _complete(client, app, SEC, t_id, 'PROYECTO', 'SECRETARIA').status_code == 409
    # El tesista no puede ejecutar el paso de Secretaría ni un paso posterior.
    assert _complete(client, app, EST, t_id, 'PROYECTO', 'SECRETARIA').status_code == 403
    # Sin documento no se puede presentar.
    assert _complete(client, app, EST, t_id, 'PROYECTO', 'PRESENTACION').status_code == 400
    # Otro tesista no accede al expediente.
    other = client.get(f'/api/stages/thesis/{t_id}/workflow', headers=_h(app, "otro@unheval.edu.pe"))
    assert other.status_code == 403
    # Una etapa posterior no puede iniciarse.
    assert _complete(client, app, EST, t_id, 'BORRADOR', 'PRESENTACION').status_code == 409
    assert _complete(client, app, EST, t_id, 'NOEXISTE', 'PRESENTACION').status_code == 404


def test_project_stage_with_observation_cycle(app, client):
    t_id = _new_thesis(app)
    client.get(f'/api/stages/thesis/{t_id}/workflow', headers=_h(app, EST))
    _add_document(app, t_id, 'PROYECTO')

    assert _complete(client, app, EST, t_id, 'PROYECTO', 'PRESENTACION').status_code == 200
    with app.app_context():
        assert db.session.get(Thesis, t_id).status == 'EN_REVISION'
    assert _complete(client, app, SEC, t_id, 'PROYECTO', 'SECRETARIA').status_code == 200
    assert _complete(client, app, SEC, t_id, 'PROYECTO', 'JURADO').status_code == 200

    # El decisor debe ser jurado designado.
    assert _complete(client, app, "doc6@unheval.edu.pe", t_id, 'PROYECTO', 'DECISION',
                     decision='aprobado').status_code == 403
    assert _complete(client, app, SEC, t_id, 'PROYECTO', 'DECISION', decision='aprobado').status_code == 403
    # Observar exige detallar las observaciones.
    assert _complete(client, app, JUR, t_id, 'PROYECTO', 'DECISION', decision='observado').status_code == 400
    obs = _complete(client, app, JUR, t_id, 'PROYECTO', 'DECISION', decision='observado',
                    note='Precisar el marco teórico')
    assert obs.status_code == 200
    with app.app_context():
        assert db.session.get(Thesis, t_id).status == 'OBSERVADO'
        decision = StageStep.query.filter_by(thesis_id=t_id, stage_code='PROYECTO', step_code='DECISION').one()
        assert decision.status == 'observado' and decision.cycles == 1
        assert ThesisStage.query.filter_by(thesis_id=t_id, code='PROYECTO').one().status == 'observado'

    # El tesista presenta el levantamiento y el jurado vuelve a evaluar.
    assert _complete(client, app, EST, t_id, 'PROYECTO', 'PRESENTACION').status_code == 200
    with app.app_context():
        assert db.session.get(Thesis, t_id).status == 'EN_REVISION'
        decision = StageStep.query.filter_by(thesis_id=t_id, stage_code='PROYECTO', step_code='DECISION').one()
        assert decision.status == 'en_proceso'
    assert _complete(client, app, JUR, t_id, 'PROYECTO', 'DECISION', decision='aprobado').status_code == 200

    # La resolución exige el número indicado por el usuario (no se inventa).
    assert _complete(client, app, SEC, t_id, 'PROYECTO', 'RESOLUCION').status_code == 400
    done = _complete(client, app, SEC, t_id, 'PROYECTO', 'RESOLUCION', reference='RD-123-2026')
    assert done.status_code == 200
    data = done.get_json()['workflow']
    assert data['current_stage'] == 'BORRADOR'
    assert data['stages'][0]['completed'] is True
    assert data['stages'][0]['steps'][-1]['reference'] == 'RD-123-2026'


def test_tesista_cannot_withdraw_submitted_stage(app, client):
    t_id = _new_thesis(app)
    client.get('/api/stages/my/flow', headers=_h(app, EST))

    with app.app_context():
        stage = ThesisStage.query.filter_by(thesis_id=t_id, code='PROYECTO').one()
        stage.status = 'en_revision'
        stage.submitted_at = datetime.utcnow()
        stage_id = stage.id
        db.session.commit()

    response = client.post(
        f'/api/stages/thesis/{t_id}/stages/{stage_id}/withdraw',
        headers=_h(app, EST),
    )

    assert response.status_code == 409
    assert 'ya fue enviada' in response.get_json()['error']
    with app.app_context():
        stage = db.session.get(ThesisStage, stage_id)
        assert stage.status == 'en_revision'
        assert stage.submitted_at is not None


def test_stage_submission_notifies_secretaria(app):
    """Cada envío del tesista debe aparecer de inmediato a Secretaría."""
    t_id = _new_thesis(app)
    with app.app_context():
        thesis = db.session.get(Thesis, t_id)
        stage = StageFlowService.ensure_stages(thesis)[0]
        for doc_type in (
            'FUT', 'PROYECTO', 'CARTA_APROBACION', 'BOLETA_PAGO',
        ):
            db.session.add(Document(
                thesis_id=t_id,
                thesis_stage_id=stage.id,
                name=f'{doc_type}.pdf',
                type=doc_type,
                file_path=f'{doc_type}.pdf',
            ))
        db.session.flush()

        tesista = User.query.filter_by(email=EST).one()
        secretaria = User.query.filter_by(email=SEC).one()
        StageFlowService.submit(thesis, stage, tesista, 'TESISTA')

        notices = Notification.query.filter_by(user_id=secretaria.id).all()
        assert any('Nuevo envío del tesista' in notice.message for notice in notices)


def test_tesista_cannot_withdraw_stage_after_new_jury_observation(app, client):
    t_id = _new_thesis(app)
    client.get('/api/stages/my/flow', headers=_h(app, EST))

    with app.app_context():
        stage = ThesisStage.query.filter_by(thesis_id=t_id, code='PROYECTO').one()
        submitted_at = datetime.utcnow()
        stage.status = 'en_revision'
        stage.submitted_at = submitted_at
        stage_id = stage.id
        jury_user = User.query.filter_by(email=JUR).one()
        db.session.add(StageObservation(
            thesis_stage_id=stage_id,
            author_user_id=jury_user.id,
            author_role='JURADO',
            content='Revisar el documento',
            created_at=submitted_at + timedelta(seconds=1),
        ))
        db.session.commit()

    response = client.post(
        f'/api/stages/thesis/{t_id}/stages/{stage_id}/withdraw',
        headers=_h(app, EST),
    )

    assert response.status_code == 409
    assert 'ya fue enviada' in response.get_json()['error']
    with app.app_context():
        assert db.session.get(ThesisStage, stage_id).status == 'en_revision'


def test_jury_must_be_complete_before_review(app, client):
    t_id = _new_thesis(app, with_jury=False)
    client.get(f'/api/stages/thesis/{t_id}/workflow', headers=_h(app, EST))
    _add_document(app, t_id)
    _complete(client, app, EST, t_id, 'PROYECTO', 'PRESENTACION')
    _complete(client, app, SEC, t_id, 'PROYECTO', 'SECRETARIA')
    res = _complete(client, app, SEC, t_id, 'PROYECTO', 'JURADO')
    assert res.status_code == 409


def test_full_flow_to_closure(app, client):
    t_id = _new_thesis(app)
    client.get(f'/api/stages/thesis/{t_id}/workflow', headers=_h(app, EST))
    _add_document(app, t_id, 'PROYECTO')

    # Etapa 1
    for who, step, extra in [(EST, 'PRESENTACION', {}), (SEC, 'SECRETARIA', {}), (SEC, 'JURADO', {}),
                             (JUR, 'DECISION', {'decision': 'aprobado'}),
                             (SEC, 'RESOLUCION', {'reference': 'RD-1'})]:
        assert _complete(client, app, who, t_id, 'PROYECTO', step, **extra).status_code == 200, step

    # Etapa 2
    _add_document(app, t_id, 'BORRADOR')
    for who, step, extra in [(EST, 'PRESENTACION', {}), (SEC, 'VALIDACION', {}), (SEC, 'JURADO', {})]:
        assert _complete(client, app, who, t_id, 'BORRADOR', step, **extra).status_code == 200, step
    assert _complete(client, app, JUR, t_id, 'BORRADOR', 'DECISION', decision='aprobado').status_code == 200
    with app.app_context():
        assert db.session.get(Thesis, t_id).status == 'APROBADO'  # apto para sustentar
    assert _complete(client, app, SEC, t_id, 'BORRADOR', 'SIMILITUD').status_code == 409
    _set(app, t_id, turnitin_percentage=12.0)
    assert _complete(client, app, SEC, t_id, 'BORRADOR', 'SIMILITUD').status_code == 200

    # Etapa 3: cada paso exige lo que ya registran las rutas de sustentación.
    assert _complete(client, app, EST, t_id, 'SUSTENTACION', 'SOLICITUD').status_code == 200
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'PROGRAMACION').status_code == 409
    from datetime import datetime
    _set(app, t_id, defense_date=datetime(2026, 12, 15, 11, 0))
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'PROGRAMACION').status_code == 200
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'RESOLUCION', reference='RD-2').status_code == 200
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'ACTO_PUBLICO').status_code == 200
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'CALIFICACION').status_code == 409
    _set(app, t_id, defense_result='UNANIMIDAD', defense_score=17.0)
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'CALIFICACION').status_code == 200
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'ACTA').status_code == 409
    _set(app, t_id, defense_act_signed=True)
    assert _complete(client, app, SEC, t_id, 'SUSTENTACION', 'ACTA').status_code == 200

    # Cierre y seguimiento
    assert _complete(client, app, EST, t_id, 'CIERRE', 'DOCUMENTACION_FINAL').status_code == 200
    assert _complete(client, app, SEC, t_id, 'CIERRE', 'REPOSITORIO').status_code == 409
    _set(app, t_id, repository_status='DEPOSITADO')
    final = _complete(client, app, SEC, t_id, 'CIERRE', 'REPOSITORIO')
    assert final.status_code == 200
    data = final.get_json()['workflow']
    assert data['finished'] is True and data['progress_percent'] == 100
    with app.app_context():
        assert all(s.status == 'completado'
                   for s in ThesisStage.query.filter_by(thesis_id=t_id).all())
        # 18 pasos en total: 16 ordinarios y 2 decisiones del jurado.
        assert StageEvent.query.filter_by(thesis_id=t_id, event_type='paso_completado').count() == 16
        assert StageEvent.query.filter_by(thesis_id=t_id, event_type='paso_aprobado').count() == 2
