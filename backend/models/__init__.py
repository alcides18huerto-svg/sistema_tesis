"""
Paquete de modelos SQLAlchemy del sistema de tesis UNHEVAL.
Exporta todos los modelos para su registro automático en SQLAlchemy y Flask-Migrate.
"""

from backend.models.role import Role
from backend.models.user import User
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.thesis_member import ThesisMember
from backend.models.thesis_meeting import ThesisMeeting
from backend.models.document import Document
from backend.models.jury import Jury
from backend.models.evaluation import Evaluation
from backend.models.observation import Observation
from backend.models.dictamen import Dictamen
from backend.models.notification import Notification
from backend.models.holiday import Holiday
from backend.models.audit_log import AuditLog
from backend.models.ai_prediction import AIPrediction
from backend.models.ai_llm_config import AILLMConfig
from backend.models.revoked_token import RevokedToken
from backend.models.thesis_stage import ThesisStage, StageObservation, StageEvent
from backend.models.stage_step import StageStep
from backend.models.system_setting import SystemSetting

__all__ = [
    "StageStep",
    "SystemSetting",
    "Role",
    "User",
    "Student",
    "Teacher",
    "Thesis",
    "ThesisMember",
    "ThesisMeeting",
    "Document",
    "Jury",
    "Evaluation",
    "Observation",
    "Dictamen",
    "Notification",
    "Holiday",
    "AuditLog",
    "AIPrediction",
    "AILLMConfig",
    "RevokedToken",
    "ThesisStage", "StageObservation", "StageEvent",
]
