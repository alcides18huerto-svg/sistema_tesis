"""Regla de conformación de ternas por categoría docente (UNHEVAL).

- Los 3 primeros docentes PRINCIPAL integran la terna titular.
- Un AUXILIAR y un AUDITOR se eligen al azar.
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
    JURY_ROLE_AUDITOR,
    JURY_ROLE_AUXILIAR,
    JURY_ROLE_PRESIDENTE,
    JURY_ROLE_SECRETARIO,
    JURY_ROLE_VOCAL,
    THESIS_PRINCIPALS_COUNT,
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

    def test_three_principals_are_titulares(self):
        suggestion = TeacherService.propose_committee(seed=1)
        principal_ids = {m['teacher_id'] for m in suggestion['main']}
        expected = {t.id for t in sorted(self.principals, key=lambda t: t.id)[:THESIS_PRINCIPALS_COUNT]}
        self.assertEqual(principal_ids, expected)
        self.assertEqual(suggestion['missing'], {})

    def test_required_roles_are_assigned(self):
        suggestion = TeacherService.propose_committee(seed=1)
        roles = [m['role'] for m in suggestion['main']]
        self.assertEqual(roles[:3], [JURY_ROLE_PRESIDENTE, JURY_ROLE_SECRETARIO, JURY_ROLE_VOCAL])

    def test_one_auxiliar_and_one_auditor_at_random(self):
        suggestion = TeacherService.propose_committee(seed=7)
        extras = suggestion['extras']
        self.assertEqual(len(extras), 2)
        by_role = {m['role']: m for m in extras}
        self.assertIn(JURY_ROLE_AUXILIAR, by_role)
        self.assertIn(JURY_ROLE_AUDITOR, by_role)
        self.assertIn(by_role[JURY_ROLE_AUXILIAR]['teacher_id'], {t.id for t in self.auxiliaries})
        self.assertIn(by_role[JURY_ROLE_AUDITOR]['teacher_id'], {t.id for t in self.auditors})

    def test_random_seed_is_reproducible(self):
        first = TeacherService.propose_committee(seed=42)
        second = TeacherService.propose_committee(seed=42)
        self.assertEqual(
            [m['teacher_id'] for m in first['extras']],
            [m['teacher_id'] for m in second['extras']],
        )

    def test_no_teacher_is_repeated(self):
        suggestion = TeacherService.propose_committee(seed=3)
        ids = [m['teacher_id'] for m in suggestion['main'] + suggestion['extras']]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(ids), THESIS_TOTAL_JURIES_COUNT)

    def test_missing_categories_are_reported(self):
        Teacher.query.filter(Teacher.category == 'AUDITOR').delete()
        db.session.commit()
        suggestion = TeacherService.propose_committee(seed=5)
        self.assertEqual(suggestion['missing'].get('AUDITOR'), 1)
        self.assertTrue(any('auditor' in w.lower() for w in suggestion['warnings']))

    def test_counts_by_category(self):
        counts = TeacherService.count_by_category()
        self.assertEqual(counts['PRINCIPAL'], 7)
        self.assertEqual(counts['AUXILIAR'], 3)
        self.assertEqual(counts['AUDITOR'], 2)


if __name__ == '__main__':
    unittest.main()
