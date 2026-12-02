"""Regresiones de seguridad: JWT, inyección, ZIP bomb y SSRF."""
import io
import os
import sys
import unittest
import zipfile
from datetime import timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import jwt  # noqa: E402
from flask_jwt_extended import create_access_token  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.services import llm_service  # noqa: E402
from backend.utils.validators import validate_upload_content  # noqa: E402

PASSWORD = 'ClaveSegura123'


class FakeFile:
    def __init__(self, filename, data):
        self.filename = filename
        self.name = filename
        self.stream = data

    def save(self, path):
        with open(path, 'wb') as fh:
            fh.write(self.stream.getvalue())


class TestSecurityHardening(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()
        self.role = Role(name='ADMINISTRADOR', description='admin')
        db.session.add(self.role)
        db.session.flush()
        self.user = User(email='seguridad@unheval.edu.pe', first_name='Seg',
                         last_name='Prueba', role_id=self.role.id, is_active=True)
        self.user.set_password(PASSWORD)
        db.session.add(self.user)
        db.session.commit()
        with self.app.app_context():
            self.token = create_access_token(
                identity=str(self.user.id), additional_claims={'role': 'ADMINISTRADOR'})

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def _auth(self, token):
        return {'Authorization': f'Bearer {token}'}

    def test_jwt_alg_none_rejected(self):
        forged = jwt.encode({'sub': str(self.user.id), 'role': 'ADMINISTRADOR'},
                            key='', algorithm='none')
        resp = self.client.get('/api/theses/', headers=self._auth(forged))
        self.assertIn(resp.status_code, (401, 422))

    def test_jwt_wrong_signature_rejected(self):
        forged = jwt.encode({'sub': str(self.user.id), 'role': 'ADMINISTRADOR'},
                            key='clave-mala', algorithm='HS256')
        resp = self.client.get('/api/theses/', headers=self._auth(forged))
        self.assertIn(resp.status_code, (401, 422))

    def test_jwt_expired_beyond_leeway_rejected(self):
        expired = create_access_token(
            identity=str(self.user.id),
            additional_claims={'role': 'ADMINISTRADOR'},
            expires_delta=timedelta(seconds=-60),
        )
        resp = self.client.get('/api/theses/', headers=self._auth(expired))
        self.assertEqual(resp.status_code, 401)

    def test_token_in_query_string_rejected(self):
        resp = self.client.get(f'/api/theses/?token={self.token}')
        self.assertEqual(resp.status_code, 401)

    def test_sql_injection_in_search_is_inert(self):
        resp = self.client.get("/api/theses/?search='%20OR%201=1--",
                               headers=self._auth(self.token))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json(), [])

    def test_path_traversal_on_document_is_rejected(self):
        resp = self.client.get('/api/documents/file/..%2f..%2fetc%2fpasswd',
                               headers=self._auth(self.token))
        self.assertIn(resp.status_code, (400, 404, 422))

    def test_zip_bomb_docx_rejected_on_upload(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
            zf.writestr('word/document.xml', '<w:document>' + ('x' * (11 * 1024 * 1024)) + '</w:document>')
        buf.seek(0)
        self.assertFalse(validate_upload_content('bomba.docx', FakeFile('bomba.docx', buf)))

    def test_ssrf_provider_url_rejected(self):
        for url in ('http://169.254.169.254/latest/meta-data',
                    'http://192.168.1.1/', 'ftp://ejemplo.com/v1'):
            self.assertIsNotNone(llm_service.validate_provider_url(url), url)
        self.assertIsNone(llm_service.validate_provider_url('https://api.openai.com/v1'))

    def test_proxy_debug_log_is_not_written(self):
        proxy = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'proxy.php')
        with open(proxy, encoding='utf-8') as fh:
            source = fh.read()
        self.assertNotIn('PROXY_BODY', source)
        self.assertNotIn('sistema_tesis_debug_proxy.log', source)


class TestMessagesBoundToStudent(unittest.TestCase):
    """El destinatario de un mensaje debe ser el titular del expediente."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()
        roles = {n: Role(name=n, description=n) for n in ('SECRETARIA', 'TESISTA')}
        db.session.add_all(roles.values())
        db.session.flush()

        def user(email, role):
            u = User(email=email, first_name='Msg', last_name='Prueba',
                     role_id=roles[role].id, is_active=True)
            u.set_password(PASSWORD)
            db.session.add(u)
            db.session.flush()
            return u

        staff = user('msg-staff@unheval.edu.pe', 'SECRETARIA')
        owner = user('msg-owner@unheval.edu.pe', 'TESISTA')
        other = user('msg-other@unheval.edu.pe', 'TESISTA')
        s1 = Student(user_id=owner.id, student_code='MSG001', faculty='Psicología', school='Posgrado')
        s2 = Student(user_id=other.id, student_code='MSG002', faculty='Psicología', school='Posgrado')
        db.session.add_all([s1, s2])
        db.session.flush()
        self.thesis = Thesis(title='Tesis mensajería', student_id=s1.id, status='REGISTRADO')
        db.session.add(self.thesis)
        db.session.commit()
        self.staff_token = create_access_token(identity=str(staff.id),
                                               additional_claims={'role': 'SECRETARIA'})
        self.owner_id, self.other_id = owner.id, other.id

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def _post(self, recipient_id):
        return self.client.post('/api/messages/', data={
            'content': 'Mensaje de prueba',
            'thesis_id': str(self.thesis.id),
            'recipient_id': str(recipient_id),
        }, headers={'Authorization': f'Bearer {self.staff_token}'},
            content_type='multipart/form-data')

    def test_thesis_list_exposes_student_id(self):
        resp = self.client.get('/api/theses/',
                               headers={'Authorization': f'Bearer {self.staff_token}'})
        self.assertEqual(resp.status_code, 200)
        self.assertIn('student_id', resp.get_json()[0])

    def test_message_to_wrong_student_rejected(self):
        resp = self._post(self.other_id)
        self.assertEqual(resp.status_code, 400)
        self.assertIn('destinatario no está asignado', resp.get_json()['error'])

    def test_message_to_thesis_owner_accepted(self):
        resp = self._post(self.owner_id)
        self.assertEqual(resp.status_code, 201)


if __name__ == '__main__':
    unittest.main()
