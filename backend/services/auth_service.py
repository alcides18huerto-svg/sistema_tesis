from flask_jwt_extended import create_access_token
from backend.models.user import User
from backend.models.role import Role
from backend.extensions import db
from backend.services import login_guard
from datetime import datetime, timedelta
from backend.utils.constants import canonical_role_name, ROLE_TESISTA
import logging

logger = logging.getLogger(__name__)

GENERIC_ERROR = "Credenciales incorrectas o usuario inactivo."
SUSPENDED_ERROR = (
    "Cuenta suspendida por intentos fallidos. "
    "Contacta al administrador para reactivarla."
)


def _locked_message(seconds):
    return (
        "Demasiados intentos fallidos. "
        f"Tu acceso está bloqueado por {login_guard.describe(seconds)}. "
        "Intenta de nuevo más tarde."
    )


class AuthService:
    @staticmethod
    def authenticate(email: str, password: str):
        """
        Valida credenciales aplicando la política de bloqueo escalonado.

        Devuelve (resultado, error) donde error es un dict:
            {"code": ..., "message": ..., "retry_after"?: segundos}
        y code es: credenciales_invalidas | cuenta_bloqueada | cuenta_suspensa
        """
        clean_email = email.strip().lower() if email else ""
        # Se busca sin filtrar por is_active para poder informar bloqueos y
        # suspensiones (el filtrado ocurre después).
        user = User.query.filter_by(email=clean_email).first()

        if user is None:
            # Mensaje genérico: no revela si el correo existe
            return None, {"code": "credenciales_invalidas", "message": GENERIC_ERROR}

        # ── Cuenta suspendida por la política de intentos ────────────────────
        if user.suspended_at is not None:
            return None, {"code": "cuenta_suspensa", "message": SUSPENDED_ERROR}

        # ── Cuenta con bloqueo vigente ───────────────────────────────────────
        now = datetime.utcnow()
        if login_guard.is_locked(user, now):
            retry = login_guard.retry_after_seconds(user, now)
            return None, {
                "code": "cuenta_bloqueada",
                "message": _locked_message(retry),
                "retry_after": retry,
            }

        # Desactivada manualmente por el administrador: mensaje genérico
        if not user.is_active:
            return None, {"code": "credenciales_invalidas", "message": GENERIC_ERROR}

        # ── Contraseña incorrecta → registrar intento y escalar ──────────────
        if not user.check_password(password):
            outcome = login_guard.register_failure(user, now)
            db.session.commit()
            logger.info(
                "LOGIN fallido para %s (fallos=%s, estado=%s)",
                clean_email[:80], user.failed_attempts, outcome["status"],
            )
            if outcome["status"] == "suspended":
                return None, {"code": "cuenta_suspensa", "message": SUSPENDED_ERROR}
            if outcome["status"] == "locked":
                retry = outcome["retry_after"]
                return None, {
                    "code": "cuenta_bloqueada",
                    "message": _locked_message(retry),
                    "retry_after": retry,
                }
            return None, {"code": "credenciales_invalidas", "message": GENERIC_ERROR}

        # ── Contraseña correcta: limpiar contadores y emitir JWT ─────────────
        login_guard.register_success(user)
        db.session.commit()

        role = Role.query.get(user.role_id)
        role_name = canonical_role_name(role.name if role else None) or ROLE_TESISTA

        additional_claims = {
            "role": role_name,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email
        }

        token = create_access_token(
            identity=str(user.id),
            additional_claims=additional_claims,
            expires_delta=timedelta(hours=8)
        )

        return {
            "token": token,
            "user": {
                "id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": role_name
            }
        }, None
