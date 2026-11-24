from backend.models.audit_log import AuditLog
from backend.extensions import db
from flask import request
from flask_jwt_extended import get_jwt_identity
import logging
import os

logger = logging.getLogger(__name__)


class AuditService:
    @staticmethod
    def log(action: str, user_id: int = None, entity_type: str = None, entity_id: int = None):
        """
        Registra una acción sensible en la bitácora de auditoría.
        Si no se indica user_id, se toma el identidad del JWT actual.
        """
        try:
            if user_id is None:
                try:
                    identity = get_jwt_identity()
                    user_id = int(identity) if identity is not None else None
                except Exception:
                    user_id = None

            # La IP del cliente solo se toma de X-Forwarded-For si el despliegue
            # lo declara explícitamente; de lo contrario el header es spoofable.
            ip_address = (request.remote_addr or "127.0.0.1") if request else "127.0.0.1"
            trust_forwarded = os.environ.get(
                'TRUST_X_FORWARDED_FOR', '0'
            ).strip().lower() in ('1', 'true', 'yes', 'si', 'sí')
            if trust_forwarded and request:
                forwarded = request.headers.get('X-Forwarded-For', '')
                if forwarded:
                    ip_address = forwarded.split(',')[0].strip()

            entry = AuditLog(
                user_id=user_id,
                action=action,
                entity_type=entity_type,
                entity_id=entity_id,
                ip_address=ip_address
            )
            db.session.add(entry)
            db.session.commit()
        except Exception:
            db.session.rollback()
            logger.exception("Error registrando auditoría")
