"""Recuperación de contraseña mediante código de verificación al correo.

Flujo:
    1. `request_code(email)`  -> genera un código OTP, lo guarda hasheado y lo
       envía al correo institucional. La respuesta es siempre genérica para no
       revelar si el correo existe.
    2. `reset_password(email, code, new_password)` -> valida el código vigente y
       actualiza la contraseña. Un restablecimiento correcto limpia además el
       bloqueo escalonado (login_guard.register_success).
"""
import logging
import secrets
from datetime import datetime, timedelta

from flask import current_app
from werkzeug.security import generate_password_hash, check_password_hash

from backend.models.user import User
from backend.extensions import db
from backend.services import login_guard
from backend.services.email_service import EmailService

logger = logging.getLogger(__name__)

MIN_PASSWORD_LENGTH = 8


class PasswordResetService:
    @staticmethod
    def is_email_configured() -> bool:
        return EmailService.is_configured()

    @staticmethod
    def request_code(email: str):
        """Genera y envía un código. Devuelve siempre (True, None) para no
        filtrar la existencia de la cuenta."""
        clean_email = (email or '').strip().lower()
        user = User.query.filter_by(email=clean_email).first() if clean_email else None
        if user is None or not user.is_active:
            return True, None

        cfg = current_app.config
        now = datetime.utcnow()

        # Control de reenvíos: ignorar solicitudes demasiado seguidas
        resend_seconds = cfg.get('RESET_CODE_RESEND_SECONDS', 60)
        if user.reset_code_sent_at and (now - user.reset_code_sent_at).total_seconds() < resend_seconds:
            return True, None

        ttl_minutes = cfg.get('RESET_CODE_TTL_MINUTES', 15)
        code = f"{secrets.randbelow(10 ** 6):06d}"

        user.reset_code_hash = generate_password_hash(code)
        user.reset_code_expires = now + timedelta(minutes=ttl_minutes)
        user.reset_code_attempts = 0
        user.reset_code_sent_at = now
        db.session.commit()

        if not EmailService.send_verification_code(user.email, code, ttl_minutes):
            logger.error('No se pudo enviar el código de recuperación a %s', user.email)
        return True, None

    @staticmethod
    def reset_password(email: str, code: str, new_password: str):
        """Valida el código y cambia la contraseña. Devuelve (ok, error_code)."""
        clean_email = (email or '').strip().lower()
        user = User.query.filter_by(email=clean_email).first() if clean_email else None
        if user is None or not user.is_active:
            return False, 'codigo_invalido'

        cfg = current_app.config
        now = datetime.utcnow()

        if not user.reset_code_hash or not user.reset_code_expires:
            return False, 'codigo_invalido'

        if now > user.reset_code_expires:
            PasswordResetService._clear(user)
            db.session.commit()
            return False, 'codigo_expirado'

        max_attempts = cfg.get('RESET_CODE_MAX_ATTEMPTS', 5)
        if (user.reset_code_attempts or 0) >= max_attempts:
            PasswordResetService._clear(user)
            db.session.commit()
            return False, 'codigo_invalido'

        if not code or not PasswordResetService._check_code(user.reset_code_hash, code):
            user.reset_code_attempts = (user.reset_code_attempts or 0) + 1
            db.session.commit()
            return False, 'codigo_invalido'

        if not new_password or len(new_password) < MIN_PASSWORD_LENGTH:
            return False, 'clave_corta'

        user.set_password(new_password)
        PasswordResetService._clear(user)
        login_guard.register_success(user)  # también limpia bloqueos vigentes
        db.session.commit()
        return True, None

    @staticmethod
    def _check_code(stored_hash: str, code: str) -> bool:
        try:
            return check_password_hash(stored_hash, code)
        except Exception:
            return False

    @staticmethod
    def _clear(user):
        user.reset_code_hash = None
        user.reset_code_expires = None
        user.reset_code_attempts = 0
        user.reset_code_sent_at = None
