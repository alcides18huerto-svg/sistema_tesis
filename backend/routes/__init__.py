"""
Paquete de rutas (blueprints) de la API REST.
Importar este módulo registra/expone todos los blueprints del sistema.
"""

from backend.routes.auth_routes import auth_bp
from backend.routes.thesis_routes import thesis_bp
from backend.routes.calendar_routes import calendar_bp
from backend.routes.ai_routes import ai_bp
from backend.routes.user_routes import user_bp
from backend.routes.document_routes import document_bp
from backend.routes.evaluation_routes import evaluation_bp
from backend.routes.jury_routes import jury_bp
from backend.routes.notification_routes import notification_bp
from backend.routes.message_routes import message_bp
from backend.routes.observation_routes import observation_bp
from backend.routes.report_routes import report_bp

# Mapeo para registrar todos los blueprints con sus prefijos de URL.
ALL_BLUEPRINTS = [
    (auth_bp, "/api/auth"),
    (thesis_bp, "/api/theses"),
    (calendar_bp, "/api/calendar"),
    (ai_bp, "/api/ai"),
    (user_bp, "/api/users"),
    (document_bp, "/api/documents"),
    (evaluation_bp, "/api/evaluations"),
    (jury_bp, "/api/juries"),
    (notification_bp, "/api/notifications"),
    (message_bp, "/api/messages"),
    (observation_bp, "/api/observations"),
    (report_bp, "/api/reports"),
]

__all__ = ["auth_bp", "thesis_bp", "calendar_bp", "ai_bp", "user_bp",
           "document_bp", "evaluation_bp", "jury_bp", "notification_bp", "message_bp",
           "observation_bp", "report_bp", "ALL_BLUEPRINTS"]
