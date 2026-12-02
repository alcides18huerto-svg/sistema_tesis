"""
Pruebas de seguridad del backend SISTEMA-TESIS-UNHEVAL.

Ejecuta contra SQLite (archivo temporal) vía TEST_DATABASE_URI para no
depender de PostgreSQL. Cubre: endurecimiento de configuración, JWT,
matriz de autorización, anti-IDOR, validación de subida, CORS y rate-limit.
"""
import io
import os
import sys
import unittest

# Fuerza el uso de SQLite para todos los tests (antes de importar backend.*)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import backend.models  # noqa: E402,F401  (registra todos los modelos)
from flask_jwt_extended import create_access_token  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.config import Config  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.teacher import Teacher  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.document import Document  # noqa: E402
from backend.models.jury import Jury  # noqa: E402

BASE_ROLES = ('ADMINISTRADOR', 'SECRETARIA', 'JURADO', 'TESISTA')
PASSWORD = 'Passw0rd123'


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


class TestConfigSecurity(unittest.TestCase):
    """Endurecimiento de la configuración (sin secretos por defecto)."""

    def test_secrets_not_default(self):
        self.assertTrue(Config.SECRET_KEY)
        self.assertTrue(Config.JWT_SECRET_KEY)
        self.assertNotIn(Config.SECRET_KEY.lower(), ('change-me', 'changeme', 'secret'))
        self.assertNotIn(Config.JWT_SECRET_KEY.lower(), ('change-me', 'changeme', 'secret'))

    def test_jwt_only_headers(self):
        self.assertEqual(Config.JWT_TOKEN_LOCATION, ['headers'])

    def test_cors_allowlist_without_wildcard(self):
        self.assertTrue(Config.CORS_ORIGINS)
        for origin in Config.CORS_ORIGINS:
            self.assertNotEqual(origin.strip(), '*')
            self.assertTrue(origin.startswith('http'))

    def test_content_length_limited(self):
        self.assertGreater(Config.MAX_CONTENT_LENGTH, 0)
        self.assertLessEqual(Config.MAX_CONTENT_LENGTH, 200 * 1024 * 1024)

    def test_test_uri_is_sqlite(self):
        self.assertIn('sqlite', Config.SQLALCHEMY_DATABASE_URI)


class TestBase(unittest.TestCase):
    app = None
    client = None

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()
        self.seed()
        db.session.commit()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ── Fábricas de datos ──────────────────────────────────────────────
    def seed(self):
        self.roles = {}
        for name in BASE_ROLES:
            role = Role(name=name, description=name)
            db.session.add(role)
            self.roles[name] = role
        db.session.flush()

    def make_user(self, email, role_name, active=True):
        user = User(
            email=email,
            first_name='Nombre',
            last_name='Apellido',
            role_id=self.roles[role_name].id,
            is_active=active,
        )
        user.set_password(PASSWORD)
        db.session.add(user)
        db.session.flush()
        return user

    def make_student(self, user, code):
        student = Student(
            user_id=user.id,
            student_code=code,
            faculty='Ingeniería',
            school='Ingeniería de Sistemas',
        )
        db.session.add(student)
        db.session.flush()
        return student

    def make_teacher(self, user, category='PRINCIPAL'):
        teacher = Teacher(
            user_id=user.id,
            teacher_code=f'T{user.id:04d}',
            department='Ingeniería',
            academic_degree='Magister',
            category=category,
        )
        db.session.add(teacher)
        db.session.flush()
        return teacher

    def make_thesis(self, student, title='Tesis de prueba'):
        thesis = Thesis(title=title, student_id=student.id, status='REGISTRADO')
        db.session.add(thesis)
        db.session.flush()
        return thesis

    def make_document(self, thesis, name='tesis.pdf'):
        document = Document(
            thesis_id=thesis.id,
            name=name,
            type='PDF_TESIS',
            file_path='archivos/e3a1b2c3.pdf',
        )
        db.session.add(document)
        db.session.flush()
        return document

    def token_for(self, user, role, extra_claims=None):
        claims = {'role': role}
        if extra_claims:
            claims.update(extra_claims)
        return create_access_token(identity=str(user.id), additional_claims=claims)


class TestApiSecurity(TestBase):
    """Autenticación, JWT y cabeceras de seguridad globales."""

    def test_unauthenticated_endpoints_rejected(self):
        for method, url in [
            ('GET', '/api/auth/me'),
            ('GET', '/api/theses/'),
            ('GET', '/api/documents/thesis/1'),
            ('POST', '/api/documents/upload'),
        ]:
            resp = self.client.open(url, method=method)
            self.assertEqual(resp.status_code, 401, f'{method} {url} debe exigir token')

    def test_health_has_security_headers(self):
        resp = self.client.get('/api/health')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(resp.headers.get('X-Frame-Options'), 'DENY')
        self.assertIn('no-store', resp.headers.get('Cache-Control', ''))

    def test_login_wrong_credentials_generic(self):
        resp = self.client.post('/api/auth/login', json={
            'email': 'nadie@unheval.edu.pe',
            'password': 'incorrecta',
        })
        self.assertEqual(resp.status_code, 401)
        body = resp.get_json()
        self.assertNotIn('nadie@unheval.edu.pe', str(body))
        self.assertNotIn('existe', str(body).lower())

    def test_login_success_returns_token(self):
        student = self.make_student(
            self.make_user('alumno@unheval.edu.pe', 'TESISTA'),
            '20205555',
        )
        db.session.commit()
        resp = self.client.post('/api/auth/login', json={
            'email': 'ALUMNO@unheval.edu.pe',
            'password': PASSWORD,
        })
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertIn('token', body)
        self.assertEqual(body['user']['id'], student.user_id)
        self.assertEqual(body['user']['role'], 'TESISTA')

    def test_disabled_user_token_rejected(self):
        student = self.make_student(
            self.make_user('inactivo@unheval.edu.pe', 'TESISTA', active=False),
            '20206666',
        )
        db.session.commit()
        token = self.token_for(student.user, 'TESISTA')
        resp = self.client.get('/api/auth/me', headers=_auth(token))
        self.assertEqual(resp.status_code, 401)

    def test_roles_claim_stale_is_ignored(self):
        """Un JWT con claim role=ADMINISTRADOR no otorga privilegios si en BD es estudiante."""
        student = self.make_student(
            self.make_user('falso-admin@unheval.edu.pe', 'TESISTA'),
            '20207777',
        )
        db.session.commit()
        token = self.token_for(student.user, 'ADMINISTRADOR', {'role': 'ADMINISTRADOR'})
        # Se envía el archivo para que la única barrera posible sea el rol:
        # TESISTA solo puede subir documentos a sus propias tesis.
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 test'), 'tesis.pdf'),
                'thesis_id': '1',
                'name': 'tesis',
                'type': 'PDF_TESIS',
            },
            content_type='multipart/form-data',
            headers=_auth(token),
        )
        self.assertEqual(resp.status_code, 403, 'El rol real (BD) debe prevalecer sobre el claim')

    def test_not_found_is_generic(self):
        student = self.make_student(
            self.make_user('owner@unheval.edu.pe', 'TESISTA'),
            '20208888',
        )
        db.session.commit()
        token = self.token_for(student.user, 'TESISTA')
        resp = self.client.get('/api/theses/99999999', headers=_auth(token))
        self.assertEqual(resp.status_code, 404)


class TestAuthorizationMatrix(TestBase):
    """Matriz de autorización rol × recurso y anti-IDOR."""

    def setUp(self):
        super().setUp()
        self.owner_user = self.make_user('owner@unheval.edu.pe', 'TESISTA')
        self.owner = self.make_student(self.owner_user, '20201111')
        self.intruder_user = self.make_user('intruso@unheval.edu.pe', 'TESISTA')
        self.intruder = self.make_student(self.intruder_user, '20202222')
        self.staff_user = self.make_user('sec@unheval.edu.pe', 'SECRETARIA')
        self.teacher_user = self.make_user('docente@unheval.edu.pe', 'JURADO')
        self._teacher = self.make_teacher(self.teacher_user)
        # Terna completa: 3 titulares + 2 accesitarios en reserva.
        self._principals = [self._teacher] + [
            self.make_teacher(self.make_user(f'principal{i}@unheval.edu.pe', 'JURADO'))
            for i in (2, 3)
        ]
        self._auxiliar = self.make_teacher(
            self.make_user('auxiliar@unheval.edu.pe', 'JURADO'), category='AUXILIAR'
        )
        self._auditor = self.make_teacher(
            self.make_user('auditor@unheval.edu.pe', 'JURADO'), category='AUDITOR'
        )
        self.thesis = self.make_thesis(self.owner)
        self.document = self.make_document(self.thesis)
        db.session.commit()

        self.owner_token = self.token_for(self.owner_user, 'TESISTA')
        self.intruder_token = self.token_for(self.intruder_user, 'TESISTA')
        self.staff_token = self.token_for(self.staff_user, 'SECRETARIA')
        self.teacher_token = self.token_for(self.teacher_user, 'JURADO')

    def test_owner_can_read_own_thesis(self):
        resp = self.client.get(f'/api/theses/{self.thesis.id}',
                               headers=_auth(self.owner_token))
        self.assertEqual(resp.status_code, 200)

    def test_intruder_cannot_read_other_thesis(self):
        resp = self.client.get(f'/api/theses/{self.thesis.id}',
                               headers=_auth(self.intruder_token))
        self.assertEqual(resp.status_code, 403)

    def test_intruder_cannot_list_other_thesis_documents(self):
        resp = self.client.get(f'/api/documents/thesis/{self.thesis.id}',
                               headers=_auth(self.intruder_token))
        self.assertEqual(resp.status_code, 403)

    def test_intruder_cannot_download_document(self):
        resp = self.client.get(f'/api/documents/file/{self.document.id}',
                               headers=_auth(self.intruder_token))
        self.assertEqual(resp.status_code, 403)

    def test_owner_can_list_own_documents(self):
        resp = self.client.get(f'/api/documents/thesis/{self.thesis.id}',
                               headers=_auth(self.owner_token))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.get_json()), 1)

    def test_teacher_outside_jury_cannot_read(self):
        resp = self.client.get(f'/api/theses/{self.thesis.id}',
                               headers=_auth(self.teacher_token))
        self.assertEqual(resp.status_code, 403)

    def test_teacher_assigned_as_jury_can_read(self):
        jury = Jury(
            thesis_id=self.thesis.id,
            teacher_id=self._teacher.id,
            role='PRESIDENTE',
        )
        db.session.add(jury)
        db.session.commit()
        resp = self.client.get(f'/api/theses/{self.thesis.id}',
                               headers=_auth(self.teacher_token))
        self.assertEqual(resp.status_code, 200)

    def _committee_payload(self):
        """Terna válida: 3 titulares y los dos accesitarios obligatorios."""
        return {'juries': [
            {'teacher_id': self._principals[0].id, 'role': 'PRESIDENTE'},
            {'teacher_id': self._principals[1].id, 'role': 'SECRETARIO'},
            {'teacher_id': self._principals[2].id, 'role': 'VOCAL'},
            {'teacher_id': self._auxiliar.id, 'role': 'ACCESITARIO_1'},
            {'teacher_id': self._auditor.id, 'role': 'ACCESITARIO_2'},
        ]}

    def test_student_cannot_assign_jury(self):
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=self._committee_payload(),
            headers=_auth(self.owner_token),
        )
        self.assertEqual(resp.status_code, 403)

    def test_assign_committee_requires_both_accesitarios(self):
        payload = self._committee_payload()
        payload['juries'] = payload['juries'][:3]
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=payload,
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('Accesitario', resp.get_json().get('error', ''))

    def test_assign_committee_keeps_manual_roles_over_teacher_category(self):
        """La categoría no debe reemplazar el cargo seleccionado por Secretaría."""
        payload = {'juries': [
            {'teacher_id': self._auxiliar.id, 'role': 'PRESIDENTE'},
            {'teacher_id': self._principals[1].id, 'role': 'SECRETARIO'},
            {'teacher_id': self._principals[2].id, 'role': 'VOCAL'},
            {'teacher_id': self._principals[0].id, 'role': 'ACCESITARIO_1'},
            {'teacher_id': self._auditor.id, 'role': 'ACCESITARIO_2'},
        ]}
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=payload,
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 200, resp.get_json())

    def test_legacy_auxiliar_and_auditor_are_stored_as_reserves(self):
        """Clientes previos no pueden crear evaluadores extra por esos cargos."""
        payload = self._committee_payload()
        payload['juries'][3]['role'] = 'AUXILIAR'
        payload['juries'][4]['role'] = 'AUDITOR'

        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=payload,
            headers=_auth(self.staff_token),
        )

        self.assertEqual(resp.status_code, 200, resp.get_json())
        reserves = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO'
        ).order_by(Jury.reserve_slot).all()
        self.assertEqual(
            [(jury.reserve_slot, jury.status) for jury in reserves],
            [(1, 'EN_RESERVA'), (2, 'EN_RESERVA')],
        )

    def test_reserve_accesitario_cannot_read_thesis_or_documents(self):
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=self._committee_payload(),
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 200, resp.get_json())

        reserve_user = User.query.get(self._auxiliar.user_id)
        reserve_token = self.token_for(reserve_user, 'JURADO')
        thesis_resp = self.client.get(
            f'/api/theses/{self.thesis.id}', headers=_auth(reserve_token)
        )
        documents_resp = self.client.get(
            f'/api/documents/thesis/{self.thesis.id}', headers=_auth(reserve_token)
        )
        self.assertEqual(thesis_resp.status_code, 403)
        self.assertEqual(documents_resp.status_code, 403)

    def test_assign_valid_committee_starts_review(self):
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=self._committee_payload(),
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json().get('count'), 5)
        self.assertEqual(len(Jury.query.filter_by(thesis_id=self.thesis.id).all()), 5)

    def test_assign_committee_requires_complete_request_documents(self):
        db.session.delete(self.document)
        for doc_type in ('CARTA_APROBACION', 'BOLETA_PAGO', 'FUT'):
            db.session.add(Document(
                thesis_id=self.thesis.id,
                name=doc_type,
                type=doc_type,
                file_path=f'{doc_type.lower()}.pdf',
            ))
        db.session.commit()

        payload = self._committee_payload()
        payload['solo_jurados'] = True
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=payload,
            headers=_auth(self.staff_token),
        )

        self.assertEqual(resp.status_code, 400)
        self.assertIn('Documento de tesis', resp.get_json()['error'])

        db.session.add(Document(
            thesis_id=self.thesis.id,
            name='PDF_TESIS',
            type='PDF_TESIS',
            file_path='proyecto.pdf',
        ))
        db.session.commit()
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=payload,
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 200, resp.get_json())
        self.assertEqual(resp.get_json().get('count'), 5)

    def test_jury_upload_requires_signed_pdf_type_and_accepted_assignment(self):
        jury = Jury(thesis_id=self.thesis.id, teacher_id=self._principals[0].id,
                    role='PRESIDENTE', status='ACEPTADO')
        db.session.add(jury)
        db.session.commit()
        teacher_token = self.token_for(self.teacher_user, 'DOCENTE')
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 signed'), 'informe.pdf'),
                'thesis_id': str(self.thesis.id),
                'name': 'Informe',
                'type': 'INFORME_JURADO',
                'stage': 'PROYECTO',
            },
            content_type='multipart/form-data',
            headers=_auth(teacher_token),
        )
        self.assertEqual(resp.status_code, 201, resp.get_json())
        self.assertEqual(resp.get_json()['document']['type'], 'INFORME_JURADO')

    def test_student_cannot_upload_documents(self):
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 test'), 'tesis.pdf'),
                'thesis_id': str(self.thesis.id),
                'name': 'tesis',
                'type': 'PDF_TESIS',
            },
            content_type='multipart/form-data',
            headers=_auth(self.intruder_token),
        )
        self.assertEqual(resp.status_code, 403)

    def test_student_cannot_register_thesis_for_another(self):
        resp = self.client.post(
            '/api/theses/',
            json={
                'title': 'Falsa tesis',
                'student_code': self.owner.student_code,
            },
            headers=_auth(self.intruder_token),
        )
        self.assertEqual(resp.status_code, 403)


class TestDocumentValidation(TestBase):
    """Validación de subida de archivos."""

    def setUp(self):
        super().setUp()
        self.staff_user = self.make_user('sec2@unheval.edu.pe', 'SECRETARIA')
        student = self.make_student(
            self.make_user('ow2@unheval.edu.pe', 'TESISTA'),
            '20203333',
        )
        self.thesis = self.make_thesis(student)
        db.session.commit()
        self.staff_token = self.token_for(self.staff_user, 'SECRETARIA')

    def test_exe_upload_rejected(self):
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'MZ\x90\x00 payload'), 'malware.exe'),
                'thesis_id': str(self.thesis.id),
                'name': 'malware',
                'type': 'PDF_TESIS',
            },
            content_type='multipart/form-data',
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('Formato no permitido', resp.get_json()['error'])

    def test_student_project_upload_rejects_corrupt_docx(self):
        student = self.make_student(
            self.make_user('project-student@unheval.edu.pe', 'TESISTA'),
            '20204444',
        )
        thesis = self.make_thesis(student)
        token = self.token_for(student.user, 'TESISTA')
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'word'), 'proyecto.docx'),
                'thesis_id': str(thesis.id),
                'name': 'Proyecto',
                'type': 'PROYECTO',
            },
            content_type='multipart/form-data',
            headers=_auth(token),
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('dañado', resp.get_json()['error'])

    def test_pdf_upload_requires_visible_name_clean(self):
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 ok'), 'tesis-final.pdf'),
                'thesis_id': str(self.thesis.id),
                'name': '<script>alert(1)</script>',
                'type': 'PDF_TESIS',
            },
            content_type='multipart/form-data',
            headers=_auth(self.staff_token),
        )
        self.assertEqual(resp.status_code, 201)
        name = resp.get_json()['document']['name']
        self.assertNotIn('<script>', name)


class TestLoginRateLimit(unittest.TestCase):
    """Rate-limit del login: 2 intentos por minuto → 429 al tercero."""

    def test_login_blocked_after_limit(self):
        from backend.config import Config as _BaseConfig

        class _RateLimitConfig(_BaseConfig):
            MAX_LOGIN_ATTEMPTS_PER_MINUTE = 2

        app = create_app(_RateLimitConfig)
        with app.app_context():
            db.drop_all()
            db.create_all()
            role = Role(name='TESISTA', description='x')
            db.session.add(role)
            db.session.flush()
            user = User(
                email='rate@unheval.edu.pe',
                first_name='A',
                last_name='B',
                role_id=role.id,
                is_active=True,
            )
            user.set_password(PASSWORD)
            db.session.add(user)
            db.session.commit()

        client = app.test_client()
        bad = {'email': 'rate@unheval.edu.pe', 'password': 'clave-incorrecta'}
        self.assertEqual(client.post('/api/auth/login', json=bad).status_code, 401)
        self.assertEqual(client.post('/api/auth/login', json=bad).status_code, 401)
        self.assertEqual(client.post('/api/auth/login', json=bad).status_code, 429)


def tearDownModule():
    """Libera los engines de SQLAlchemy para cerrar las conexiones sqlite."""
    for cls in (TestConfigSecurity, TestApiSecurity, TestAuthorizationMatrix,
                TestDocumentValidation, TestLoginRateLimit):
        app = getattr(cls, 'app', None)
        if app is not None:
            with app.app_context():
                try:
                    app.extensions['sqlalchemy'].engines[None].dispose()
                except Exception:
                    pass


if __name__ == '__main__':
    unittest.main()
