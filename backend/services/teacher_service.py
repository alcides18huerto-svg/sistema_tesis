"""Directorio de jurados y sugerencias de integrantes para Secretaría.

La categoría docente es informativa. La terna se compone manualmente: Secretaría
elige los cinco docentes y asigna Presidente, Secretario, Vocal, Accesitario 1
y Accesitario 2. Una sugerencia nunca fija cargos.
"""
import random

from backend.models.teacher import Teacher
from backend.models.user import User
from backend.models.role import Role
from backend.utils.constants import (
    ALL_POSGRADO_JURY_ROLES,
    canonical_role_name,
    ROLE_JURADO,
    TEACHER_CATEGORIES,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_LABELS,
    TEACHER_CATEGORY_PRINCIPAL,
    THESIS_TOTAL_JURIES_COUNT,
)


def normalize_category(value) -> str:
    """Normaliza la categoria; cualquier valor desconocido -> AUXILIAR."""
    clean = (value or '').strip().upper()
    return clean if clean in TEACHER_CATEGORIES else TEACHER_CATEGORY_AUXILIAR


def category_label(value) -> str:
    return TEACHER_CATEGORY_LABELS.get(normalize_category(value), 'Docente auxiliar')


class TeacherService:
    @staticmethod
    def category_of(teacher) -> str:
        return normalize_category(getattr(teacher, 'category', None))

    @staticmethod
    def is_principal(teacher) -> bool:
        return TeacherService.category_of(teacher) == TEACHER_CATEGORY_PRINCIPAL

    @staticmethod
    def get_by_category(category: str):
        """Jurados activos de una categoria (solo cuentas habilitadas)."""
        teachers = Teacher.query.all()
        wanted = normalize_category(category)
        return [
            t for t in teachers
            if TeacherService.category_of(t) == wanted and TeacherService._is_active(t)
        ]

    @staticmethod
    def _is_active(teacher) -> bool:
        user = User.query.get(teacher.user_id) if teacher else None
        role = Role.query.get(user.role_id) if user else None
        return bool(
            user
            and user.is_active
            and canonical_role_name(role.name if role else None) == ROLE_JURADO
        )

    @staticmethod
    def count_by_category() -> dict:
        counters = {c: 0 for c in TEACHER_CATEGORIES}
        for teacher in Teacher.query.all():
            if TeacherService._is_active(teacher):
                counters[TeacherService.category_of(teacher)] += 1
        return counters

    @staticmethod
    def eligible_for_role(teacher, role: str) -> bool:
        """True si un jurado activo puede asumir el cargo elegido manualmente."""
        role = (role or '').upper()
        if not TeacherService._is_active(teacher):
            return False
        return role in ALL_POSGRADO_JURY_ROLES

    @staticmethod
    def propose_committee(seed=None) -> dict:
        """Sugiere cinco jurados activos sin asignar cargos.

        ``main`` y ``extras`` se conservan para clientes previos, pero ninguno
        de sus elementos incluye un rol; el cliente debe pedir los cinco cargos
        manualmente antes de enviar la terna.
        """
        rng = random.Random(seed)
        candidates = sorted(
            (teacher for teacher in Teacher.query.all() if TeacherService._is_active(teacher)),
            key=lambda teacher: teacher.id,
        )
        selected = rng.sample(
            candidates,
            k=min(THESIS_TOTAL_JURIES_COUNT, len(candidates)),
        )
        warnings = []
        missing = {}
        if len(selected) < THESIS_TOTAL_JURIES_COUNT:
            missing['JURADOS'] = THESIS_TOTAL_JURIES_COUNT - len(selected)
            warnings.append(
                f"Se requieren {THESIS_TOTAL_JURIES_COUNT} jurados activos distintos y "
                f"solo hay {len(selected)} disponibles."
            )

        members = [TeacherService._member(teacher) for teacher in selected]

        return {
            "members": members,
            # Compatibilidad con la forma anterior de la respuesta. No indican
            # cargos ni categorías obligatorias.
            "main": members[:3],
            "extras": members[3:],
            "warnings": warnings,
            "missing": missing,
            "random_seed": seed,
        }

    @staticmethod
    def _member(teacher, role_name=None):
        user = User.query.get(teacher.user_id) if teacher else None
        category = TeacherService.category_of(teacher)
        result = {
            "teacher_id": teacher.id,
            "name": (
                f"{user.first_name} {user.last_name}".strip() if user else "N/A"
            ),
            "category": category,
            "category_label": category_label(category),
            "teacher_code": teacher.teacher_code,
            "department": teacher.department,
            "academic_degree": teacher.academic_degree,
        }
        if role_name:
            result["role"] = role_name
        return result
