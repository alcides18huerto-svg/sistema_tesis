"""Sugerencias de jurados para Secretaría.

La sugerencia propone cinco docentes activos sin imponer cargos por categoría.
Secretaría define manualmente Presidente, Secretario, Vocal, Accesitario 1 y
Accesitario 2 al confirmar la terna.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401 (fuerza SQLite + uploads temporales)

from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.teacher import Teacher  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.services.teacher_service import TeacherService, normalize_category  # noqa: E402
from backend.utils.constants import (  # noqa: E402
    JURY_ROLE_ACCESITARIO_1,
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
    THESIS_TOTAL_JURIES_COUNT,
)

PASSWORD = 'ClaveSegura123'


class TestCommitteeRule(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def setUp(self):
        db.session.remove()
        db.drop_all()
        db.create_all()

        role = Role(name='JURADO', description='Docente')
        db.session.add(role)
        db.session.flush()

        self.principals = [
            self._teacher(f'principal{i}@unheval.edu.pe', f'P{i}', 'PRINCIPAL')
            for i in range(7)
        ]
        self.auxiliaries = [
            self._teacher(f'aux{i}@unheval.edu.pe', f'A{i}', 'AUXILIAR')
            for i in range(3)
        ]
        self.auditors = [
            self._teacher(f'aud{i}@unheval.edu.pe', f'D{i}', 'AUDITOR')
            for i in range(2)
        ]
        db.session.commit()

    def _teacher(self, email, code, category):
        user = User(email=email, first_name=category, last_name=code, role_id=1)
        user.set_password(PASSWORD)
        db.session.add(user)
        db.session.flush()
        teacher = Teacher(
            user_id=user.id,
            teacher_code=code,
            department='Ingeniería de Sistemas',
            category=category,
        )
        db.session.add(teacher)
        db.session.flush()
        return teacher

    def test_normalize_category_defaults_to_auxiliar(self):
        self.assertEqual(normalize_category(None), 'AUXILIAR')
        self.assertEqual(normalize_category('principal'), 'PRINCIPAL')
        self.assertEqual(normalize_category('otra'), 'AUXILIAR')

    def test_suggestion_returns_five_distinct_active_teachers(self):
        suggestion = TeacherService.propose_committee(seed=1)
        members = suggestion['members']
        self.assertEqual(len(members), THESIS_TOTAL_JURIES_COUNT)
        self.assertEqual(
            len({member['teacher_id'] for member in members}),
            THESIS_TOTAL_JURIES_COUNT,
        )
        self.assertEqual(suggestion['missing'], {})

    def test_suggestion_never_assigns_roles(self):
        suggestion = TeacherService.propose_committee(seed=1)
        self.assertEqual(suggestion['main'], suggestion['members'][:3])
        self.assertEqual(suggestion['extras'], suggestion['members'][3:])
        self.assertTrue(
            all('role' not in member for member in suggestion['members'])
        )

    def test_random_seed_is_reproducible(self):
        first = TeacherService.propose_committee(seed=42)
        second = TeacherService.propose_committee(seed=42)
        self.assertEqual(
            [member['teacher_id'] for member in first['members']],
            [member['teacher_id'] for member in second['members']],
        )

    def test_categories_do_not_restrict_manual_positions(self):
        auxiliary = self.auxiliaries[0]
        for role in (
            JURY_ROLE_PRESIDENTE,
            JURY_ROLE_SECRETARIO,
            JURY_ROLE_VOCAL,
            JURY_ROLE_ACCESITARIO_1,
        ):
            self.assertTrue(TeacherService.eligible_for_role(auxiliary, role))

    def test_inactive_teachers_are_excluded(self):
        selected = {
            self.principals[0].id,
            self.principals[1].id,
            self.auxiliaries[0].id,
            self.auxiliaries[1].id,
            self.auditors[0].id,
        }
        for teacher in Teacher.query.all():
            teacher.user.is_active = teacher.id in selected
        db.session.commit()

        suggestion = TeacherService.propose_committee(seed=5)
        self.assertEqual(
            {member['teacher_id'] for member in suggestion['members']},
            selected,
        )

    def test_fewer_than_five_active_teachers_are_reported(self):
        selected = {teacher.id for teacher in self.principals[:4]}
        for teacher in Teacher.query.all():
            teacher.user.is_active = teacher.id in selected
        db.session.commit()

        suggestion = TeacherService.propose_committee(seed=5)
        self.assertEqual(len(suggestion['members']), 4)
        self.assertEqual(suggestion['missing'].get('JURADOS'), 1)
        self.assertTrue(any('5 jurados activos' in warning for warning in suggestion['warnings']))

    def test_counts_by_category(self):
        counts = TeacherService.count_by_category()
        self.assertEqual(counts['PRINCIPAL'], 7)
        self.assertEqual(counts['AUXILIAR'], 3)
        self.assertEqual(counts['AUDITOR'], 2)


if __name__ == '__main__':
    unittest.main()
