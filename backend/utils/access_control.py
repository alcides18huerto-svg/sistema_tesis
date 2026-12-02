"""Control de acceso centralizado (anti-IDOR) para el Sistema de Tesis UNHEVAL."""
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.thesis import Thesis
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.document import Document
from backend.utils.constants import (
    ACTIVE_JURY_STATUSES,
    canonical_role_name,
    TITULAR_JURY_ROLES,
    is_accesitario_role,
    ROLE_ADMIN,
    ROLE_SECRETARIA,
    ROLE_JURADO,
    ROLE_TESISTA,
)

STAFF_ROLES = (ROLE_ADMIN, ROLE_SECRETARIA)


def is_active_jury(jury: Jury | None) -> bool:
    """True si el jurado tiene paso habilitado (no está en reserva, incumplido ni rechazado).

    Un ACCESITARIO permanece en estado EN_RESERVA sin acceso a la tesis ni
    archivos hasta que un titular incumpla y se le active formalmente.
    """
    if not jury:
        return False
    st = (getattr(jury, 'status', None) or '').strip().upper()
    if st not in ACTIVE_JURY_STATUSES:
        return False
    role = (getattr(jury, 'role', None) or '').strip().upper()
    if is_accesitario_role(role):
        # La activación debe dejar ambas evidencias de trazabilidad. No basta
        # cambiar el estado del registro para dar acceso al expediente.
        return (
            getattr(jury, 'activated_at', None) is not None
            and getattr(jury, 'replaces_jury_id', None) is not None
            and (getattr(jury, 'substituted_role', None) or '').strip().upper()
            in TITULAR_JURY_ROLES
        )
    # Solo Presidente, Secretario y Vocal son miembros evaluadores vigentes.
    # Los nombres históricos AUXILIAR/AUDITOR se bloquean arriba como reservas.
    return role in TITULAR_JURY_ROLES


def get_student_by_user(user_id) -> Student | None:
    return Student.query.filter_by(user_id=user_id).first()


def get_teacher_by_user(user_id) -> Teacher | None:
    return Teacher.query.filter_by(user_id=user_id).first()


def user_is_staff(role: str | None) -> bool:
    return role in STAFF_ROLES


def can_access_thesis(user, role: str | None, thesis: Thesis | None) -> bool:
    """True si el usuario puede ver la tesis (detalle, documentos, evaluaciones)."""
    if not thesis or not user:
        return False
    if user_is_staff(role):
        return True
    if role == ROLE_TESISTA:
        student = get_student_by_user(user.id)
        return bool(student and thesis.student_id == student.id)
    if role in (ROLE_JURADO, 'JURADO'):
        teacher = get_teacher_by_user(user.id)
        if not teacher:
            return False
        # Solo jurados con paso habilitado (excluye accesitarios en reserva o sustituidos).
        if any(j.teacher_id == teacher.id and is_active_jury(j) for j in thesis.juries):
            return True
        # Asesor designado: comparación estricta por ID.
        # Nunca por nombre: coincidencias de apellido ("Quispe", "Flores")
        # otorgaban acceso a expedientes ajenos.
        return _is_advisor(teacher, thesis)
    return False


def _is_advisor(teacher: Teacher | None, thesis: Thesis | None) -> bool:
    """True si el docente es el asesor designado del expediente (por ID)."""
    if not teacher or not thesis:
        return False
    advisor_id = getattr(thesis, 'advisor_teacher_id', None)
    return bool(advisor_id) and int(advisor_id) == int(teacher.id)


def can_access_thesis_id(user, role: str | None, thesis_id: int) -> bool:
    thesis = db_get_thesis(thesis_id)
    return can_access_thesis(user, role, thesis)


def db_get_thesis(thesis_id: int):
    return Thesis.query.get(thesis_id)


def can_access_document(user, role: str | None, document: Document | None) -> bool:
    if not document:
        return False
    thesis = Thesis.query.get(document.thesis_id)
    return can_access_thesis(user, role, thesis)


def can_access_evaluation(user, role: str | None, evaluation: Evaluation | None) -> bool:
    if not evaluation:
        return False
    jury = Jury.query.get(evaluation.jury_id)
    if not jury:
        return False
    if user_is_staff(role):
        return True
    if role == ROLE_JURADO:
        teacher = get_teacher_by_user(user.id)
        return bool(teacher and jury.teacher_id == teacher.id and is_active_jury(jury))
    if role == ROLE_TESISTA:
        thesis = Thesis.query.get(jury.thesis_id)
        return can_access_thesis(user, role, thesis)
    return False


def can_modify_observation(user, role: str | None, observation) -> bool:
    """Solo jurado asignado / secretaría / admin pueden marcar observación resuelta."""
    if not observation:
        return False
    if user_is_staff(role):
        return True
    if role == ROLE_JURADO:
        evaluation = Evaluation.query.get(observation.evaluation_id)
        if not evaluation:
            return False
        jury = Jury.query.get(evaluation.jury_id)
        teacher = get_teacher_by_user(user.id)
        return bool(jury and teacher and jury.teacher_id == teacher.id and is_active_jury(jury))
    return False


def can_manage_jury(user, role: str | None, jury: Jury | None) -> bool:
    """Aceptar/rechazar jurado: solo el docente asignado (o staff)."""
    if not jury:
        return False
    if user_is_staff(role):
        return True
    if role == ROLE_JURADO:
        teacher = get_teacher_by_user(user.id)
        return bool(teacher and jury.teacher_id == teacher.id and is_active_jury(jury))
    return False


def can_access_notification(user, notification) -> bool:
    return bool(user and notification and notification.user_id == user.id)
