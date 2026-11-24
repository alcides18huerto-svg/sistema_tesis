"""Tokens JWT revocados (logout / desactivación de usuario).

La blocklist persistente sustituye al ``set`` en memoria: sobrevive a
reinicios del proceso y funciona aunque la API se ejecute en varios workers.
"""
from datetime import datetime

from backend.extensions import db


class RevokedToken(db.Model):
    __tablename__ = 'revoked_tokens'

    jti = db.Column(db.String(64), primary_key=True)
    revoked_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    #componente informativo: caducidad del access token revocado
    expires_at = db.Column(db.DateTime, nullable=True)

    def to_dict(self):
        return {
            "jti": self.jti,
            "revoked_at": self.revoked_at.isoformat() if self.revoked_at else None,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
        }
