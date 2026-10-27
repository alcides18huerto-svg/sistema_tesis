"""
Pruebas de la recuperación de contraseña mediante código de verificación.

Flujo (backend/services/password_reset_service.py):
    1. POST /api/auth/forgot-password -> código OTP al correo institucional.
    2. POST /api/auth/reset-password  -> valida el código y cambia la contraseña.

El envío real de correo se reemplaza por un mock (no hay SMTP en los tests).
Ejecuta contra SQLite (archivo temporal) via TEST_DATABASE_URI.
"""
import os
import sys
import unittest
from datetime import datetime, timedelta
from unittest import mock

# Fuerza el uso de SQLite para todos los tests (antes de importar backend.*)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.user import User  # noqa: E402

PASSWORD = 'clave-vieja-123'
NEW_PASSWORD = 'clave-nueva-456'


class TestPasswordReset(unittest.TestCase):
    app = None
    client = None

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()
        # SMTP "configurado": el envío se mockea, sólo importa is_email_configured()
        cls.app.config['SMTP_HOST'] = 'smtp.test.local'
        cls.app.config['SMTP_FROM'] = 'no-reply@unheval.edu.pe'

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()

        self.role = Role(name='ESTUDIANTE', description='estudiante')
        db.session.add(self.role)
        db.session.flush()

        self.user = User(
            email='recupera@unheval.edu.pe',
            first_name='Luis',
            last_name='Quispe',
            role_id=self.role.id,
            is_active=True,
        )
        self.user.set_password(PASSWORD)
        db.session.add(self.user)
        db.session.commit()

        self._sent = {}

        patcher = mock.patch(
            'backend.services.password_reset_service.EmailService.send_verification_code',
            side_effect=self._fake_send,
        )
        self._send_patch = patcher.start()
        self.addCleanup(patcher.stop)

    def _fake_send(self, to_email, code, ttl_minutes):
        self._sent['to'] = to_email
        self._sent['code'] = code
        return True

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ── Helpers ──────────────────────────────────────────────────────────
    def forgot(self, email=None):
        return self.client.post('/api/auth/forgot-password', json={
            'email': email if email is not None else self.user.email,
        })

    def reset(self, code, new_password=NEW_PASSWORD, email=None):
        return self.client.post('/api/auth/reset-password', json={
            'email': email if email is not None else self.user.email,
            'code': code,
            'new_password': new_password,
        })

    def login(self, password):
        return self.client.post('/api/auth/login', json={
            'email': self.user.email,
            'password': password,
        })

    # ── Solicitud del código ─────────────────────────────────────────────
    def test_forgot_returns_generic_success_for_unknown_email(self):
        resp = self.forgot('desconocido@unheval.edu.pe')
        self.assertEqual(resp.status_code, 200)
        self.assertNotIn('code', self._sent, 'No debe enviarse correo a cuentas inexistentes')

    def test_forgot_returns_503_when_smtp_not_configured(self):
        original = self.app.config['SMTP_HOST']
        self.app.config['SMTP_HOST'] = ''
        try:
            resp = self.forgot()
        finally:
            self.app.config['SMTP_HOST'] = original
        self.assertEqual(resp.status_code, 503)
        self.assertEqual(resp.get_json()['code'], 'correo_no_configurado')

    def test_forgot_sends_six_digit_code(self):
        resp = self.forgot()
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(self._sent['to'], self.user.email)
        self.assertRegex(self._sent['code'], r'^\d{6}$')

        db.session.refresh(self.user)
        self.assertIsNotNone(self.user.reset_code_hash)
        self.assertIsNotNone(self.user.reset_code_expires)

    # ── Restablecimiento ─────────────────────────────────────────────────
    def test_full_reset_flow_changes_password(self):
        self.forgot()
        resp = self.reset(self._sent['code'])
        self.assertEqual(resp.status_code, 200)

        # La contraseña nueva funciona y la antigua ya no
        self.assertEqual(self.login(NEW_PASSWORD).status_code, 200)
        self.assertEqual(self.login(PASSWORD).status_code, 401)

        # El código queda consumido
        db.session.refresh(self.user)
        self.assertIsNone(self.user.reset_code_hash)

    def test_reset_clears_existing_lockout(self):
        # Dejar la cuenta bloqueada con 3 fallos
        for _ in range(3):
            self.login('incorrecta')
        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 3)

        self.forgot()
        self.assertEqual(self.reset(self._sent['code']).status_code, 200)

        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 0)
        self.assertIsNone(self.user.locked_until)
        self.assertEqual(self.login(NEW_PASSWORD).status_code, 200)

    def test_wrong_code_is_rejected(self):
        self.forgot()
        wrong = '000000' if self._sent['code'] != '000000' else '111111'
        resp = self.reset(wrong)
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.get_json()['code'], 'codigo_invalido')

    def test_expired_code_is_rejected(self):
        self.forgot()
        db.session.refresh(self.user)
        self.user.reset_code_expires = datetime.utcnow() - timedelta(seconds=1)
        db.session.commit()

        resp = self.reset(self._sent['code'])
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.get_json()['code'], 'codigo_expirado')

    def test_short_password_is_rejected(self):
        self.forgot()
        resp = self.reset(self._sent['code'], new_password='corta')
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.get_json()['code'], 'clave_corta')

    def test_too_many_attempts_invalidate_code(self):
        self.forgot()
        code = self._sent['code']
        wrong = '000000' if code != '000000' else '111111'

        max_attempts = self.app.config['RESET_CODE_MAX_ATTEMPTS']
        for _ in range(max_attempts):
            self.reset(wrong)

        # Incluso con el código correcto, el código quedó invalidado
        resp = self.reset(code)
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.get_json()['code'], 'codigo_invalido')

    def test_reset_requires_matching_registered_email(self):
        self.forgot('desconocido@unheval.edu.pe')
        resp = self.reset('123456', email='desconocido@unheval.edu.pe')
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.get_json()['code'], 'codigo_invalido')


def tearDownModule():
    app = TestPasswordReset.app
    if app is not None:
        with app.app_context():
            try:
                app.extensions['sqlalchemy'].engines[None].dispose()
            except Exception:
                pass


if __name__ == '__main__':
    unittest.main()
