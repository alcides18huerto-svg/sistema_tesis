"""
SISTEMA-TESIS-UNHEVAL - Backend
API REST en Flask para el Sistema Integral de Gestión, Revisión y Evaluación de Tesis de la UNHEVAL.

Incluye:
- Autenticación JWT con control de roles (RBAC)
- Motor normativo de 15 días hábiles con semáforo de plazos
- Gestión de tesis, jurados, evaluaciones, observaciones y dictámenes
- Módulos de Inteligencia Artificial y Machine Learning
- Auditoría y notificaciones
"""

__version__ = "1.0.0"
__app_name__ = "SISTEMA-TESIS-UNHEVAL"

from backend.extensions import db, migrate, ma, jwt, cors  # noqa: F401

# Re-export helpers de aplicación para acceso centralizado
from backend.utils.constants import (  # noqa: F401
    ROLE_ADMIN,
    ROLE_SECRETARIA,
    ROLE_DOCENTE,
    ROLE_ESTUDIANTE,
    WORKING_DAYS_DEADLINE,
)


def create_backend_app(config_object=None):
    """Conveniencia: fabrica la aplicación Flask usando la fábrica de app.py."""
    if config_object is None:
        from backend.config import Config
        config_object = Config
    from backend.app import create_app
    return create_app(config_class=config_object)
