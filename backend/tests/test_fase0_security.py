"""Regresiones de la Fase 0: anti-IDOR, exportación PDF y blocklist persistente."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import backend.models  # noqa: E402,F401
from flask_jwt_extended import create_access_token  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402

PASSWORD = 'Passw0rd123'
ROLES = ('ADMINISTRADOR', 'SECRETARIA', 'JURADO', 'TESISTA')


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


class TestFase0(unittest.TestCase):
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
        self.roles = {}
        for name in ROLES:
            role = Role(name=name, description=name)
            db.session.add(role)
            self.roles[name] = role
        db.session.commit()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def make_user(self, email, role_name):
        user = User(
            email=email,
            first_name='Nombre',
            last_name='Apellido',
            role_id=self.roles[role_name].id,
            is_active=True,
        )
        user.set_password(PASSWORD)
        db.session.add(user)
        db.session.flush()
        return user

    def token_for(self, user, role):
        return create_access_token(
            identity=str(user.id), additional_claims={'role': role}
        )

    def test_student_cannot_register_turnitin(self):
        user = self.make_user('tesista@unheval.edu.pe', 'TESISTA')
        student = Student(
            user_id=user.id,
            student_code='T001',
            faculty='Psicología',
            school='Psicología',
        )
        db.session.add(student)
        db.session.flush()
        from backend.models.thesis import Thesis
        thesis = Thesis(title='Tesis de prueba', student_id=student.id, status='REGISTRADO')
        db.session.add(thesis)
        db.session.commit()

        resp = self.client.post(
            f'/api/theses/{thesis.id}/turnitin',
            json={'percentage': 10},
            headers=_auth(self.token_for(user, 'TESISTA')),
        )
        self.assertEqual(resp.status_code, 403)

    def test_secretaria_can_generate_real_pdf(self):
        user = self.make_user('secretaria@unheval.edu.pe', 'SECRETARIA')
        resp = self.client.get(
            '/api/reports/pdf/expedientes',
            headers=_auth(self.token_for(user, 'SECRETARIA')),
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data.startswith(b'%PDF-1.4'))
        self.assertIn(b'%%EOF', resp.data)

    def test_student_cannot_generate_institutional_pdf(self):
        user = self.make_user('tesista2@unheval.edu.pe', 'TESISTA')
        resp = self.client.get(
            '/api/reports/pdf/expedientes',
            headers=_auth(self.token_for(user, 'TESISTA')),
        )
        self.assertEqual(resp.status_code, 403)

    def test_logout_revokes_token_persistently(self):
        user = self.make_user('admin@unheval.edu.pe', 'ADMINISTRADOR')
        token = self.token_for(user, 'ADMINISTRADOR')

        resp = self.client.get('/api/auth/me', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)

        self.assertEqual(
            self.client.post('/api/auth/logout', headers=_auth(token)).status_code, 200
        )
        self.assertEqual(
            self.client.get('/api/auth/me', headers=_auth(token)).status_code, 401
        )


if __name__ == '__main__':
    unittest.main()
