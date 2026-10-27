from backend.extensions import db
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    first_name = db.Column(db.String(50), nullable=False)
    last_name = db.Column(db.String(50), nullable=False)
    role_id = db.Column(db.Integer, db.ForeignKey('roles.id'), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # ── Bloqueo escalonado por intentos fallidos de login ──────────────────
    # failed_attempts: intentos fallidos consecutivos (se reinician al acertar)
    # locked_until:    instante en el que vuelve a permitirse el intento
    # suspended_at:    si tiene valor, la cuenta fue suspendida por la política
    #                  de intentos (distingue de una desactivación manual)
    failed_attempts = db.Column(db.Integer, nullable=False, default=0, server_default='0')
    locked_until = db.Column(db.DateTime, nullable=True)
    suspended_at = db.Column(db.DateTime, nullable=True)

    # ── Recuperación de contraseña (código de verificación por correo) ─────
    # reset_code_hash:    hash del código OTP enviado al correo institucional
    # reset_code_expires: instante en el que el código deja de ser válido
    # reset_code_attempts:intentos de validación consumidos para el código actual
    # reset_code_sent_at: momento del último envío (control de reenvíos)
    reset_code_hash = db.Column(db.String(256), nullable=True)
    reset_code_expires = db.Column(db.DateTime, nullable=True)
    reset_code_attempts = db.Column(db.Integer, nullable=False, default=0, server_default='0')
    reset_code_sent_at = db.Column(db.DateTime, nullable=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        try:
            return check_password_hash(self.password_hash, password)
        except Exception:
            return False

    def __repr__(self):
        return f"<User {self.email}>"
