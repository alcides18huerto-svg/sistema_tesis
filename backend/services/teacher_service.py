"""Categorias docentes y conformacion automatica de ternas (regla UNHEVAL).

Regla de negocio:
    * Docentes PRINCIPALES  -> siempre revisan. Aportan la terna obligatoria
      (Presidente, Secretario y Vocal).
    * Docentes AUXILIARES   -> se elige 1 al azar.
    * Docentes AUDITORES    -> se elige 1 al azar.

La propuesta automatica es solo una sugerencia: Secretaria puede cambiar los
nombres antes de confirmar. El backend valida la regla al asignar.
"""
import random

from backend.models.teacher import Teacher
from backend.models.user import User
from backend.utils.constants import (
    CATEGORY_EXTRA_ROLE,
    PRINCIPAL_JURY_ROLES,
    TEACHER_CATEGORIES,
    TEACHER_CATEGORY_AUDITOR,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_LABELS,
    TEACHER_CATEGORY_PRINCIPAL,
    THESIS_PRINCIPALS_COUNT,
)


def normalize_category(value) -> str:
    """Normaliza la categoria; cualquier valor desconocido -> AUXILIAR."""
    clean = (value or '').strip().upper()
    return clean if clean in TEACHER_CATEGORIES else TEACHER_CATEGORY_AUXILIAR


def category_label(value) -> str:
    return TEACHER_CATEGORY_LABELS.get(normalize_category(value), 'Docente auxiliar')


def principal_role(index: int) -> str:
    """Rol del n-esimo docente principal: PRESIDENTE, SECRETARIO, VOCAL, VOCAL..."""
    if index < len(PRINCIPAL_JURY_ROLES):
        return PRINCIPAL_JURY_ROLES[index]
    return PRINCIPAL_JURY_ROLES[-1]


class TeacherService:
    @staticmethod
    def category_of(teacher) -> str:
        return normalize_category(getattr(teacher, 'category', None))

    @staticmethod
    def is_principal(teacher) -> bool:
        return TeacherService.category_of(teacher) == TEACHER_CATEGORY_PRINCIPAL

    @staticmethod
    def get_by_category(category: str):
        """Docentes activos de una categoria (solo cuentas habilitadas)."""
        teachers = Teacher.query.all()
        wanted = normalize_category(category)
        return [
            t for t in teachers
            if TeacherService.category_of(t) == wanted and TeacherService._is_active(t)
        ]

    @staticmethod
    def _is_active(teacher) -> bool:
        user = User.query.get(teacher.user_id) if teacher else None
        return bool(user and user.is_active)

    @staticmethod
    def count_by_category() -> dict:
        counters = {c: 0 for c in TEACHER_CATEGORIES}
        for teacher in Teacher.query.all():
            counters[TeacherService.category_of(teacher)] += 1
        return counters

    @staticmethod
    def eligible_for_role(teacher, role: str) -> bool:
        """True si el docente puede ocupar ese rol de terna segun su categoria."""
        role = (role or '').upper()
        if not TeacherService._is_active(teacher):
            return False
        # Cualquier docente puede ocupar un rol obligatorio; solo los roles
        # extra (ASESOR / AUDITOR) exigen la categoria correspondiente.
        if role in PRINCIPAL_JURY_ROLES:
            return True
        if role == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUXILIAR]:
            return TeacherService.category_of(teacher) == TEACHER_CATEGORY_AUXILIAR
        if role == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUDITOR]:
            return TeacherService.category_of(teacher) == TEACHER_CATEGORY_AUDITOR
        return True

    @staticmethod
    def propose_committee(seed=None) -> dict:
        """Sugiere la terna completa aplicando la regla de categorias.

        Devuelve {'main': [...], 'extras': [...], 'warnings': [...], 'missing': {...}}
        donde cada miembro es {'teacher_id', 'name', 'category', 'role'}.
        No modifica la base de datos.
        """
        rng = random.Random(seed)

        candidates = [t for t in Teacher.query.all() if TeacherService._is_active(t)]
        principals = [t for t in candidates if TeacherService.is_principal(t)]
        auxiliaries = [
            t for t in candidates
            if TeacherService.category_of(t) == TEACHER_CATEGORY_AUXILIAR
        ]
        auditors = [
            t for t in candidates
            if TeacherService.category_of(t) == TEACHER_CATEGORY_AUDITOR
        ]

        warnings = []
        missing = {}

        # 1) Los PRINCIPALES siempre revisan: todos integran la terna.
        main_teachers = sorted(principals, key=lambda t: t.id)
        if len(main_teachers) < len(PRINCIPAL_JURY_ROLES):
            missing[TEACHER_CATEGORY_PRINCIPAL] = len(PRINCIPAL_JURY_ROLES) - len(main_teachers)
            warnings.append(
                f"Se requieren al menos 3 docentes PRINCIPAL y hay {len(main_teachers)}."
            )
        elif len(main_teachers) < THESIS_PRINCIPALS_COUNT:
            warnings.append(
                f"Hay {len(main_teachers)} docentes PRINCIPAL; la plena docente contempla "
                f"{THESIS_PRINCIPALS_COUNT}."
            )

        # 2) AUXILIAR y AUDITOR: uno de cada uno, al azar.
        extras = []
        for pool, category in (
            (auxiliaries, TEACHER_CATEGORY_AUXILIAR),
            (auditors, TEACHER_CATEGORY_AUDITOR),
        ):
            if pool:
                extras.append(rng.choice(pool))
            else:
                missing[category] = 1
                warnings.append(
                    f"No hay docentes {category_label(category).lower()} activos: "
                    "el complemento aleatorio no se pudo completar."
                )

        taken = {t.id for t in main_teachers} | {t.id for t in extras}
        if len(taken) != len(main_teachers) + len(extras):
            warnings.append("Se detectaron docentes repetidos; revise la terna antes de confirmar.")

        main = [
            TeacherService._member(t, principal_role(i))
            for i, t in enumerate(main_teachers)
        ]
        extra_members = [
            TeacherService._member(t, CATEGORY_EXTRA_ROLE[TeacherService.category_of(t)])
            for t in extras
        ]

        total = len(main) + len(extra_members)
        if total < THESIS_PRINCIPALS_COUNT:
            warnings.append(
                f"La terna propuesta tiene {total} miembros; la regla exige "
                f"{THESIS_PRINCIPALS_COUNT} (3 principales + 1 auxiliar + 1 auditor)."
            )

        return {
            "main": main,
            "extras": extra_members,
            "warnings": warnings,
            "missing": missing,
            "random_seed": seed,
        }

    @staticmethod
    def _member(teacher, role_name):
        user = User.query.get(teacher.user_id) if teacher else None
        category = TeacherService.category_of(teacher)
        return {
            "teacher_id": teacher.id,
            "name": (
                f"{user.first_name} {user.last_name}".strip() if user else "N/A"
            ),
            "category": category,
            "category_label": category_label(category),
            "role": role_name,
            "teacher_code": teacher.teacher_code,
            "department": teacher.department,
            "academic_degree": teacher.academic_degree,
        }
