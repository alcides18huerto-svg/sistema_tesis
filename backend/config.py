import os
from datetime import timedelta
from dotenv import load_dotenv

basedir = os.path.abspath(os.path.dirname(__file__))
env_path = os.path.join(basedir, '..', '.env')
load_dotenv(env_path)


def _require_env(name: str, default: str = None) -> str:
    """Obtiene una variable de entorno obligatoria (sin defaults inseguros)."""
    value = os.environ.get(name, default)
    if not value:
        raise RuntimeError(
            f"Variable de entorno '{name}' no definida. "
            f"Configúrala en .env antes de arrancar el sistema."
        )
    return value


def _is_truthy(value: str) -> bool:
    return str(value or '').strip().lower() in ('1', 'true', 'yes', 'on')


class Config:
    # Seguridad: sin secretos por defecto — la app no arranca si faltan.
    SECRET_KEY = _require_env('SECRET_KEY')
    JWT_SECRET_KEY = _require_env('JWT_SECRET_KEY')

    # Entorno
    FLASK_ENV = os.environ.get('FLASK_ENV', 'production')
    DEBUG = _is_truthy(os.environ.get('FLASK_DEBUG', '0'))
    TESTING = _is_truthy(os.environ.get('FLASK_TESTING', '0'))

    # Base de datos
    DB_USER = os.environ.get('DB_USER', 'postgres')
    DB_PASSWORD = _require_env('DB_PASSWORD', 'admin')
    DB_HOST = os.environ.get('DB_HOST', 'localhost')
    DB_PORT = os.environ.get('DB_PORT', '5432')
    DB_NAME = os.environ.get('DB_NAME', 'tesis_unheval_db')

    # Permite SQLite en memoria para tests unitarios de seguridad
    _sqlite_db = os.environ.get('TEST_DATABASE_URI')
    if _sqlite_db:
        SQLALCHEMY_DATABASE_URI = _sqlite_db
    else:
        if DB_HOST.startswith('/'):
            # Socket Unix con peer auth: no se usa contraseña
            SQLALCHEMY_DATABASE_URI = (
                f"postgresql+psycopg2://{DB_USER}@/{DB_NAME}?host={DB_HOST}"
            )
        else:
            SQLALCHEMY_DATABASE_URI = (
                f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
            )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # JWT: solo por header Authorization (nunca query string / cookies)
    JWT_TOKEN_LOCATION = ['headers']
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=8)
    # Sin tolerancia de reloj: el leeway anterior (2 h) extendía de facto la
    # vigencia del token a 10 h y permitía aceptar tokens ya caducados.
    JWT_DECODE_LEEWAY = timedelta(seconds=int(os.environ.get('JWT_LEEWAY_SECONDS', '30')))
    JWT_QUERY_STRING_NAME = 'token'

    # CORS: allowlist explícita (separada por comas)
    # Ejemplo: CORS_ORIGINS=http://localhost,http://localhost/vsc,http://127.0.0.1
    _cors_raw = os.environ.get(
        'CORS_ORIGINS',
        'http://localhost,http://127.0.0.1,http://localhost:5000,http://127.0.0.1:5000'
    )
    # Se descarta '*' incluso si llega por .env: con JWT en cabeceras un
    # wildcard expone la API a cualquier origen.
    CORS_ORIGINS = [o.strip() for o in _cors_raw.split(',') if o.strip() and o.strip() != '*']

    # Límites
    MAX_CONTENT_LENGTH = int(os.environ.get('MAX_CONTENT_LENGTH', str(20 * 1024 * 1024)))
    MAX_LOGIN_ATTEMPTS_PER_MINUTE = int(os.environ.get('MAX_LOGIN_ATTEMPTS', '60'))
    MAX_FORGOT_ATTEMPTS_PER_MINUTE = int(os.environ.get('MAX_FORGOT_ATTEMPTS', '5'))
    MAX_RESET_ATTEMPTS_PER_MINUTE = int(os.environ.get('MAX_RESET_ATTEMPTS', '10'))

    # ── Recuperación de contraseña (código de verificación por correo) ──────
    RESET_CODE_TTL_MINUTES = int(os.environ.get('RESET_CODE_TTL_MINUTES', '15'))
    RESET_CODE_MAX_ATTEMPTS = int(os.environ.get('RESET_CODE_MAX_ATTEMPTS', '5'))
    RESET_CODE_RESEND_SECONDS = int(os.environ.get('RESET_CODE_RESEND_SECONDS', '60'))

    # ── Servidor SMTP institucional (opcional) ──────────────────────────────
    # Si SMTP_HOST/SMTP_FROM no están definidos, el endpoint de recuperación
    # responde 'correo_no_configurado' en lugar de intentar enviar el correo.
    SMTP_HOST = os.environ.get('SMTP_HOST')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
    SMTP_USER = os.environ.get('SMTP_USER')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD')
    SMTP_FROM = os.environ.get('SMTP_FROM') or os.environ.get('SMTP_USER')
    SMTP_USE_TLS = _is_truthy(os.environ.get('SMTP_USE_TLS', '1'))
    SMTP_TIMEOUT = int(os.environ.get('SMTP_TIMEOUT', '10'))
