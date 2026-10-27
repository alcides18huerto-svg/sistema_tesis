"""
Paquete de utilidades y helpers del backend.
Incluye constantes, decoradores de seguridad (JWT/RBAC), utilidades de
seguridad (hash/verificación) y validadores institucionales.
"""

from backend.utils.constants import (  # noqa: F401
    ROLE_ADMIN,
    ROLE_SECRETARIA,
    ROLE_DOCENTE,
    ROLE_ESTUDIANTE,
    ROLES_LIST,
    THESIS_STATUS_REGISTRADO,
    THESIS_STATUS_EN_REVISION,
    THESIS_STATUS_OBSERVADO,
    THESIS_STATUS_APROBADO,
    THESIS_STATUS_RECHAZADO,
    THESIS_STATUS_SUSTENTADO,
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
    EVAL_STATUS_PENDIENTE,
    EVAL_STATUS_APROBADO,
    EVAL_STATUS_OBSERVADO,
    EVAL_STATUS_RECHAZADO,
    WORKING_DAYS_DEADLINE,
    WARNING_DAYS_URGENT,
    WARNING_DAYS_ALERT,
)
from backend.utils.decorators import token_required, role_required  # noqa: F401
from backend.utils.security import hash_password, verify_password, calculate_file_hash  # noqa: F401
from backend.utils.validators import (  # noqa: F401
    validate_unheval_email,
    validate_pdf_file,
    validate_document_file,
    validate_pdf_content,
    sanitize_string,
)

__all__ = [
    "ROLE_ADMIN",
    "ROLE_SECRETARIA",
    "ROLE_DOCENTE",
    "ROLE_ESTUDIANTE",
    "ROLES_LIST",
    "THESIS_STATUS_REGISTRADO",
    "THESIS_STATUS_EN_REVISION",
    "THESIS_STATUS_OBSERVADO",
    "THESIS_STATUS_APROBADO",
    "THESIS_STATUS_RECHAZADO",
    "THESIS_STATUS_SUSTENTADO",
    "JURY_ROLE_PRESIDENTE",
    "JURY_ROLE_SECRETARIO",
    "JURY_ROLE_VOCAL",
    "EVAL_STATUS_PENDIENTE",
    "EVAL_STATUS_APROBADO",
    "EVAL_STATUS_OBSERVADO",
    "EVAL_STATUS_RECHAZADO",
    "WORKING_DAYS_DEADLINE",
    "WARNING_DAYS_URGENT",
    "WARNING_DAYS_ALERT",
    "token_required",
    "role_required",
    "hash_password",
    "verify_password",
    "calculate_file_hash",
    "validate_unheval_email",
    "validate_pdf_file",
    "validate_document_file",
    "validate_pdf_content",
    "sanitize_string",
]
