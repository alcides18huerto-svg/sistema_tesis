"""
Pruebas del bloqueo escalonado por intentos fallidos de login.

Política (backend/services/login_guard.py):
    3 fallos -> 30 s | 4.º -> 1 min | 5.º -> 5 min | 6.º -> 10 min
    7.º -> 30 min | 8.º -> 1 hora | 9.º -> suspensión de la cuenta

Ejecuta contra SQLite (archivo temporal) via TEST_DATABASE_URI.
"""
import os
import sys
import unittest
from datetime import datetime, timedelta

# Fuerza el uso de SQLite para todos los tests (antes de importar backend.*)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

from flask_jwt_extended import create_access_token  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.services import login_guard  # noqa: E402

PASSWORD = 'clave-segura-123'


class TestLoginLockout(unittest.TestCase):
    """Bloqueo progresivo, suspensión y reactivación por el administrador."""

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

        self.role = Role(name='TESISTA', description='estudiante')
        self.admin_role = Role(name='ADMINISTRADOR', description='admin')
        db.session.add_all([self.role, self.admin_role])
        db.session.flush()

        self.user = User(
            email='bloqueo@unheval.edu.pe',
            first_name='Ana',
            last_name='Pérez',
            role_id=self.role.id,
            is_active=True,
        )
        self.user.set_password(PASSWORD)
        db.session.add(self.user)
        db.session.commit()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ── Helpers ──────────────────────────────────────────────────────────
    def login(self, password='incorrecta', email=None):
        return self.client.post('/api/auth/login', json={
            'email': email or self.user.email,
            'password': password,
        })

    def expire_lock(self):
        """Simula que el bloqueo vigente ya venció."""
        self.user.locked_until = datetime.utcnow() - timedelta(seconds=1)
        db.session.commit()

    def force_attempts(self, count):
        """Coloca el contador en un punto concreto de la escalada."""
        self.user.failed_attempts = count
        db.session.commit()

    # ── Umbrales ─────────────────────────────────────────────────────────
    def test_first_failures_do_not_lock(self):
        self.assertEqual(self.login().status_code, 401)
        self.assertEqual(self.login().status_code, 401)
        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 2)
        self.assertIsNone(self.user.locked_until)

        # Tercer intento todavía permite loguearse con la contraseña correcta
        self.assertEqual(self.login(password=PASSWORD).status_code, 200)
        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 0, 'Un login correcto reinicia el contador')

    def test_third_failure_locks_30_seconds(self):
        self.login()
        self.login()
        resp = self.login()

        self.assertEqual(resp.status_code, 423)
        body = resp.get_json()
        self.assertEqual(body['code'], 'cuenta_bloqueada')
        self.assertEqual(body['retry_after'], 30)
        self.assertIn('30 segundo', body['message'])

        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 3)
        self.assertIsNotNone(self.user.locked_until)
        self.assertTrue(login_guard.is_locked(self.user))

    def test_locked_account_rejects_even_correct_password(self):
        for _ in range(3):
            self.login()

        resp = self.login(password=PASSWORD)
        self.assertEqual(resp.status_code, 423, 'Durante el bloqueo no se acepta la contraseña')
        db.session.refresh(self.user)
        self.assertEqual(self.user.failed_attempts, 3, 'Un intento durante el bloqueo no escala')

    def test_lockout_escalation_schedule(self):
        esperado = {3: 30, 4: 60, 5: 300, 6: 600, 7: 1800, 8: 3600}
        for fallos, segundos in esperado.items():
            self.force_attempts(fallos - 1)
            resp = self.login()
            self.assertEqual(resp.status_code, 423, f'{fallos} fallos deben bloquear')
            self.assertEqual(resp.get_json()['retry_after'], segundos,
                             f'{fallos} fallos deben bloquear {segundos}s')
            self.expire_lock()

    def test_max_failures_locks_24h_without_disabling(self):
        # 7 fallos registrados -> el siguiente (8.º) bloquea 1 hora
        self.force_attempts(login_guard.SUSPEND_AFTER - 2)
        resp = self.login()
        self.assertEqual(resp.status_code, 423)
        self.assertEqual(resp.get_json()['retry_after'], 3600)

        self.expire_lock()
        resp = self.login()  # 9.º fallo -> bloqueo máximo de 24 h
        self.assertEqual(resp.status_code, 423)
        body = resp.get_json()
        self.assertEqual(body['code'], 'cuenta_bloqueada')
        self.assertEqual(body['retry_after'], login_guard.MAX_LOCK_SECONDS)

        db.session.refresh(self.user)
        self.assertTrue(self.user.is_active)
        self.assertIsNone(self.user.suspended_at)

    def test_suspended_user_blocked_with_correct_password(self):
        login_guard.unlock(self.user)          # partir de una cuenta sana
        self.user.is_active = False
        self.user.suspended_at = datetime.utcnow()
        db.session.commit()

        resp = self.login(password=PASSWORD)
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.get_json()['code'], 'cuenta_suspensa')

    def test_locked_user_payload_includes_countdown_data(self):
        for _ in range(3):
            resp = self.login()
        body = resp.get_json()
        self.assertIn('retry_after', body)
        self.assertGreaterEqual(body['retry_after'], 1)
        self.assertLessEqual(body['retry_after'], 30)

    # ── Administrador ────────────────────────────────────────────────────
    def test_admin_unlock_reactivates_suspended_user(self):
        login_guard.unlock(self.user)
        self.user.is_active = False
        self.user.suspended_at = datetime.utcnow()
        self.user.failed_attempts = 9
        db.session.commit()

        admin = User(
            email='admin-lock@unheval.edu.pe',
            first_name='Super',
            last_name='Admin',
            role_id=self.admin_role.id,
            is_active=True,
        )
        admin.set_password(PASSWORD)
        db.session.add(admin)
        db.session.commit()

        token = create_access_token(
            identity=str(admin.id),
            additional_claims={'role': 'ADMINISTRADOR'},
        )

        resp = self.client.post(
            f'/api/users/{self.user.id}/unlock',
            headers={'Authorization': f'Bearer {token}'},
        )
        self.assertEqual(resp.status_code, 200)

        db.session.refresh(self.user)
        self.assertTrue(self.user.is_active)
        self.assertIsNone(self.user.suspended_at)
        self.assertEqual(self.user.failed_attempts, 0)
        self.assertIsNone(self.user.locked_until)

        # La cuenta reactivada puede volver a entrar
        self.assertEqual(self.login(password=PASSWORD).status_code, 200)

    def test_unlock_requires_admin_role(self):
        token = create_access_token(
            identity=str(self.user.id),
            additional_claims={'role': 'TESISTA'},
        )
        resp = self.client.post(
            f'/api/users/{self.user.id}/unlock',
            headers={'Authorization': f'Bearer {token}'},
        )
        self.assertEqual(resp.status_code, 403)

    def test_reactivation_via_update_clears_lock(self):
        self.force_attempts(login_guard.SUSPEND_AFTER - 1)
        self.login()
        self.expire_lock()
        self.login()  # bloqueo máximo de 24 h

        resp = self.login()
        self.assertEqual(resp.status_code, 423)
        self.assertTrue(login_guard.is_locked(self.user))

        # Un admin reactiva desde el CRUD de usuarios
        admin = User(
            email='admin-lock2@unheval.edu.pe',
            first_name='Super',
            last_name='Admin',
            role_id=self.admin_role.id,
            is_active=True,
        )
        admin.set_password(PASSWORD)
        db.session.add(admin)
        db.session.commit()
        admin_token = create_access_token(
            identity=str(admin.id),
            additional_claims={'role': 'ADMINISTRADOR'},
        )

        resp = self.client.put(
            f'/api/users/{self.user.id}',
            json={'is_active': True},
            headers={'Authorization': f'Bearer {admin_token}'},
        )
        self.assertEqual(resp.status_code, 200)

        db.session.refresh(self.user)
        self.assertTrue(self.user.is_active)
        self.assertIsNone(self.user.suspended_at)
        self.assertEqual(self.user.failed_attempts, 0)
        self.assertEqual(self.login(password=PASSWORD).status_code, 200)


def tearDownModule():
    """Libera el engine de SQLAlchemy de este módulo."""
    app = TestLoginLockout.app
    if app is not None:
        with app.app_context():
            try:
                app.extensions['sqlalchemy'].engines[None].dispose()
            except Exception:
                pass


if __name__ == '__main__':
    unittest.main()
