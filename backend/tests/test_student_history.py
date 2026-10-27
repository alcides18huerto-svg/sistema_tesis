"""Historial del estudiante: solicitudes, revisiones y observaciones."""
import os
import sys
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401 (fuerza SQLite + uploads temporales)

from flask_jwt_extended import create_access_token  # noqa: E402

from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.document import Document  # noqa: E402
from backend.models.evaluation import Evaluation  # noqa: E402
from backend.models.jury import Jury  # noqa: E402
from backend.models.observation import Observation  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.teacher import Teacher  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.services.student_history_service import StudentHistoryService  # noqa: E402

PASSWORD = 'ClaveSegura123'
BASE_ROLES = ('ADMINISTRADOR', 'SECRETARIA', 'DOCENTE', 'ESTUDIANTE')


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


class TestStudentHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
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

        self.roles = {}
        for name in BASE_ROLES:
            role = Role(name=name, description=name)
            db.session.add(role)
            self.roles[name] = role
        db.session.flush()

        self.student_user = self._user('alumno@unheval.edu.pe', 'ESTUDIANTE', 'Ana')
        self.student = Student(
            user_id=self.student_user.id,
            student_code='20201111',
            faculty='Ingeniería',
            school='Ingeniería de Sistemas',
        )
        db.session.add(self.student)
        db.session.flush()

        self.other_user = self._user('otro@unheval.edu.pe', 'ESTUDIANTE', 'Luis')
        self.other_student = Student(
            user_id=self.other_user.id,
            student_code='20202222',
            faculty='Ingeniería',
            school='Ingeniería de Sistemas',
        )
        db.session.add(self.other_student)
        db.session.flush()

        self.staff_user = self._user('sec@unheval.edu.pe', 'SECRETARIA', 'Sec')
        self.teacher = self._teacher('docente@unheval.edu.pe', 'DOC-1')

        self.thesis = Thesis(
            title='Sistema experto para tesis',
            student_id=self.student.id,
            status='EN_REVISION',
            advisor_name='Dr. Asesor',
            expediente_code='EXP-2026-001',
        )
        db.session.add(self.thesis)
        db.session.flush()

        db.session.add(Document(
            thesis_id=self.thesis.id,
            name='tesis.pdf',
            type='PDF_TESIS',
            file_path='2026_abc.pdf',
        ))

        jury = Jury(thesis_id=self.thesis.id, teacher_id=self.teacher.id, role='PRESIDENTE')
        db.session.add(jury)
        db.session.flush()
        evaluation = Evaluation(
            jury_id=jury.id,
            status='OBSERVADO',
            start_date=datetime.utcnow(),
            due_date=datetime.utcnow() + timedelta(days=15),
        )
        db.session.add(evaluation)
        db.session.flush()
        db.session.add(Observation(
            evaluation_id=evaluation.id,
            description='Corregir el marco teórico',
            page_number=12,
        ))
        db.session.commit()

        self.token = self._token(self.student_user, 'ESTUDIANTE')
        self.other_token = self._token(self.other_user, 'ESTUDIANTE')
        self.staff_token = self._token(self.staff_user, 'SECRETARIA')

    # ── Fábricas ───────────────────────────────────────────────────────
    def _user(self, email, role_name, first_name):
        user = User(
            email=email,
            first_name=first_name,
            last_name='Prueba',
            role_id=self.roles[role_name].id,
        )
        user.set_password(PASSWORD)
        db.session.add(user)
        db.session.flush()
        return user

    def _teacher(self, email, code):
        user = self._user(email, 'DOCENTE', 'Doc')
        teacher = Teacher(
            user_id=user.id,
            teacher_code=code,
            department='Sistemas',
            category='PRINCIPAL',
        )
        db.session.add(teacher)
        db.session.flush()
        return teacher

    def _token(self, user, role):
        return create_access_token(identity=str(user.id), additional_claims={'role': role})

    # ── Servicio ───────────────────────────────────────────────────────
    def test_history_includes_solicitudes(self):
        history = StudentHistoryService.get_history_for_student(self.student_user.id)
        self.assertEqual(history['total'], 1)
        self.assertEqual(history['theses'][0]['expediente_code'], 'EXP-2026-001')

    def test_history_includes_reviews_and_observations(self):
        history = StudentHistoryService.get_history_for_student(self.student_user.id)
        thesis = history['theses'][0]
        self.assertEqual(len(thesis['reviews']), 1)
        self.assertEqual(thesis['reviews'][0]['role'], 'PRESIDENTE')
        self.assertEqual(thesis['reviews'][0]['status'], 'OBSERVADO')
        self.assertEqual(len(thesis['observations']), 1)
        self.assertEqual(thesis['observations'][0]['page_number'], 12)
        self.assertEqual(thesis['summary']['observations'], 1)

    def test_history_includes_documents_and_timeline(self):
        history = StudentHistoryService.get_history_for_student(self.student_user.id)
        thesis = history['theses'][0]
        self.assertEqual(thesis['documents'][0]['type'], 'PDF_TESIS')
        titles = [event['title'] for event in thesis['timeline']]
        self.assertTrue(any('Solicitud registrada' in t for t in titles))
        self.assertTrue(any('PDF de la tesis' in t for t in titles))

    def test_history_sorted_newest_first(self):
        older = Thesis(
            title='Solicitud anterior',
            student_id=self.student.id,
            status='REGISTRADO',
            submission_date=datetime.utcnow() - timedelta(days=30),
        )
        db.session.add(older)
        db.session.commit()
        history = StudentHistoryService.get_history_for_student(self.student_user.id)
        self.assertEqual(history['total'], 2)
        self.assertEqual(history['theses'][1]['title'], 'Solicitud anterior')

    def test_student_without_profile_returns_none(self):
        self.assertIsNone(StudentHistoryService.get_history_for_student(self.staff_user.id))

    # ── API ────────────────────────────────────────────────────────────
    def test_endpoint_returns_own_history(self):
        resp = self.client.get('/api/theses/history', headers=_auth(self.token))
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data['student']['student_code'], '20201111')
        self.assertEqual(data['current']['id'], self.thesis.id)

    def test_endpoint_empty_history_for_new_student(self):
        resp = self.client.get('/api/theses/history', headers=_auth(self.other_token))
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data['total'], 0)
        self.assertIsNone(data['current'])

    def test_endpoint_forbidden_for_non_student(self):
        resp = self.client.get('/api/theses/history', headers=_auth(self.staff_token))
        self.assertEqual(resp.status_code, 403)

    def test_student_history_by_id_is_owner_only(self):
        ok = self.client.get(
            f'/api/theses/student/{self.student.id}/history', headers=_auth(self.token)
        )
        self.assertEqual(ok.status_code, 200)

        forbidden = self.client.get(
            f'/api/theses/student/{self.student.id}/history', headers=_auth(self.other_token)
        )
        self.assertEqual(forbidden.status_code, 403)

    def test_staff_can_read_any_student_history(self):
        resp = self.client.get(
            f'/api/theses/student/{self.student.id}/history', headers=_auth(self.staff_token)
        )
        self.assertEqual(resp.status_code, 200)


if __name__ == '__main__':
    unittest.main()
