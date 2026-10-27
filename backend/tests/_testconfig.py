"""Configuración compartida para tests unitarios (fuerza SQLite en memoria/archivo).

Debe importarse ANTES de importar any módulo de backend para garantizar que
Config.SQLALCHEMY_DATABASE_URI use SQLite sin importar el orden de `discover`.
"""
import os
import tempfile

_tmp = tempfile.NamedTemporaryFile(suffix='_tesis_tests.db', delete=False)
_tmp.close()
_TEST_DB_URI = 'sqlite:///' + _tmp.name.replace(os.sep, '/')

# Uploads de los tests van a una carpeta temporal (no al UPLOAD_FOLDER real)
_tmp_upload = tempfile.mkdtemp(prefix='tesis_tests_uploads_')

# El cache de textos extraídos (IA) también vive en una carpeta temporal.
_tmp_ai_cache = tempfile.mkdtemp(prefix='tesis_tests_ai_cache_')

# El modelo entrenado por los tests tampoco escribe en el repositorio.
_tmp_ai_model = tempfile.mkdtemp(prefix='tesis_tests_ai_model_')

os.environ['TEST_DATABASE_URI'] = _TEST_DB_URI
os.environ['AI_CACHE_DIR'] = _tmp_ai_cache
os.environ['AI_MODEL_DIR'] = _tmp_ai_model
os.environ.setdefault('FLASK_TESTING', '1')
os.environ.setdefault('FLASK_DEBUG', '0')
os.environ.setdefault('MAX_LOGIN_ATTEMPTS', '10000')
os.environ.setdefault('MAX_FORGOT_ATTEMPTS', '10000')
os.environ.setdefault('MAX_RESET_ATTEMPTS', '10000')
os.environ.setdefault(
    'CORS_ORIGINS',
    'http://localhost,http://127.0.0.1,http://localhost:5000'
)

import backend.config as _backend_config  # noqa: E402

_Config = _backend_config.Config
_Config.SQLALCHEMY_DATABASE_URI = _TEST_DB_URI
_Config.TESTING = True
_Config.DEBUG = False
_Config.MAX_LOGIN_ATTEMPTS_PER_MINUTE = 10000

# Apunta el UPLOAD_FOLDER de servicios y rutas a la carpeta temporal.
# (Debe ejecutarse antes de importar esos módulos en los tests.)
import backend.services.document_service as _ds  # noqa: E402

_ds.UPLOAD_FOLDER = _tmp_upload
import backend.routes.document_routes as _dr  # noqa: E402

_dr.UPLOAD_FOLDER = _tmp_upload

# El archivo temporal de BD y la carpeta de uploads se eliminan al terminar.
import atexit  # noqa: E402
import shutil  # noqa: E402


@atexit.register
def _cleanup():
    try:
        os.unlink(_tmp.name)
    except OSError:
        pass
    shutil.rmtree(_tmp_upload, ignore_errors=True)
    shutil.rmtree(_tmp_ai_cache, ignore_errors=True)
    shutil.rmtree(_tmp_ai_model, ignore_errors=True)