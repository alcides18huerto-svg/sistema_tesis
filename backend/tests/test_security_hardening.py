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


if __name__ == '__main__':
    unittest.main()
