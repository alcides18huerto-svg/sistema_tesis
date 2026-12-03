"""Pruebas de las correcciones bloqueantes de la Fase 1.

Cubre:
  * TAREA 1 (C-1 + DB-1): asesor por ID, sin acceso por coincidencia de nombre.
  * TAREA 2 (F-6): máquina de estados y plazo de 15 días hábiles.
  * TAREA 3 (C-2): aislamiento de permisos para SECRETARIA.

Usa las fábricas de `test_security.TestBase` para arrancar con SQLite en
temporal (ver `_testconfig`).
"""
import os
import sys
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import backend.models  # noqa: E402,F401
from backend.extensions import db  # noqa: E402
from backend.models.document import Document  # noqa: E402
from backend.models.evaluation import Evaluation  # noqa: E402
from backend.models.jury import Jury  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.routes.jury_routes import default_due_datetime  # noqa: E402
from backend.services.evaluation_service import EvaluationService  # noqa: E402
from backend.services.thesis_state_machine import (  # noqa: E402
    ALLOWED_TRANSITIONS,
    ThesisStateError,
    ThesisStateMachine,
)
from backend.tests.test_security import TestBase, _auth  # noqa: E402
from backend.utils.access_control import can_access_thesis  # noqa: E402


def _hoy():
    return datetime.utcnow()


class Phase1Base(TestBase):
    """Escenario común: un tesista, dos docentes y un expediente en revisión."""

    def setUp(self):
        super().setUp()
        self.owner_user = self.make_user('tesista@unheval.edu.pe', 'TESISTA')
        self.owner = self.make_student(self.owner_user, '20201111')

        self.teacher_user = self.make_user('asesor@unheval.edu.pe', 'JURADO')
        self.teacher_user.first_name = 'Ana'
        self.teacher_user.last_name = 'Quispe'
        self.teacher = self.make_teacher(self.teacher_user)

        self.other_teacher_user = self.make_user('otro@unheval.edu.pe', 'JURADO')
        self.other_teacher_user.first_name = 'Luis'
        self.other_teacher_user.last_name = 'Quispe'
        self.other_teacher = self.make_teacher(self.other_teacher_user)

        self.staff_user = self.make_user('secretaria@unheval.edu.pe', 'SECRETARIA')
        self.admin_user = self.make_user('admin@unheval.edu.pe', 'ADMINISTRADOR')

        self.thesis = self.make_thesis(self.owner, 'Tesis con asesor real')
        self.thesis.status = 'EN_REVISION'
        self.thesis.advisor_teacher_id = self.teacher.id
        db.session.commit()

    def make_jury(self, thesis=None, teacher=None, role='PRESIDENTE',
                  due_date=None, eval_status='PENDIENTE', eval_stage='PROYECTO'):
        thesis = thesis or self.thesis
        teacher = teacher or self.teacher
        jury = Jury(thesis_id=thesis.id, teacher_id=teacher.id, role=role,
                    status='ASIGNADO')
        db.session.add(jury)
        db.session.flush()
        evaluation = Evaluation(
            jury_id=jury.id,
            eval_stage=eval_stage,
            status=eval_status,
            start_date=_hoy(),
            due_date=due_date or (_hoy() + timedelta(days=15)),
        )
        db.session.add(evaluation)
        db.session.commit()
        return jury, evaluation

    def make_signed_report(self, jury, evaluation):
        report = Document(
            thesis_id=self.thesis.id,
            name=f"Informe jurado {jury.id} {evaluation.eval_stage}".lower(),
            type="INFORME_JURADO",
            file_path=f"informe_jurado_{jury.id}.pdf",
        )
        db.session.add(report)
        db.session.commit()
        return report


# ─────────────────────────────────────────────────────────────────────────────
# TAREA 1 · Asesor por ID (C-1 + DB-1)
# ─────────────────────────────────────────────────────────────────────────────
class TestAdvisorAccessById(Phase1Base):

    def test_advisor_access_uses_teacher_id(self):
        self.assertTrue(can_access_thesis(self.teacher_user, 'JURADO', self.thesis))

    def test_same_last_name_is_not_advisor(self):
        """Regresión C-1: 'Luis Quispe' NO accede a la tesis asesorada por 'Ana Quispe'."""
        self.assertFalse(
            can_access_thesis(self.other_teacher_user, 'JURADO', self.thesis),
            'Un apellido coincidente no debe otorgar acceso al expediente',
        )

    def test_plain_text_name_grants_nothing(self):
        """`advisor_name` es solo etiqueta: escribir el nombre no autoriza."""
        self.thesis.advisor_teacher_id = None
        self.thesis.advisor_name = 'Ana Quispe'
        db.session.commit()
        self.assertFalse(can_access_thesis(self.teacher_user, 'JURADO', self.thesis))

    def test_jury_membership_still_grants_access(self):
        self.make_jury(teacher=self.other_teacher)
        self.assertTrue(can_access_thesis(self.other_teacher_user, 'JURADO', self.thesis))

    def test_staff_and_owner_keep_access(self):
        self.assertTrue(can_access_thesis(self.staff_user, 'SECRETARIA', self.thesis))
        self.assertTrue(can_access_thesis(self.owner_user, 'TESISTA', self.thesis))

    def test_teacher_outside_scope_has_no_access(self):
        outsider = self.make_user('ajeno@unheval.edu.pe', 'JURADO')
        self.make_teacher(outsider)
        self.assertFalse(can_access_thesis(outsider, 'JURADO', self.thesis))

    def test_theses_list_for_teacher_excludes_foreign_advisor(self):
        """GET /api/theses/ de un docente no incluye tesis asesoradas por otro."""
        token = self.token_for(self.other_teacher_user, 'JURADO')
        resp = self.client.get('/api/theses/', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json(), [])

    def test_update_thesis_accepts_advisor_teacher_id(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.put(
            f'/api/theses/{self.thesis.id}',
            json={'advisor_teacher_id': self.other_teacher.id},
            headers=_auth(token),
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()['advisor_teacher_id'], self.other_teacher.id)
        # El nombre mostrado se deriva del docente, no del texto enviado.
        self.assertIn('Luis', resp.get_json()['advisor_name'])

    def test_update_thesis_rejects_unknown_advisor(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.put(
            f'/api/theses/{self.thesis.id}',
            json={'advisor_teacher_id': 999999},
            headers=_auth(token),
        )
        self.assertEqual(resp.status_code, 404)


# ─────────────────────────────────────────────────────────────────────────────
# TAREA 2 · Máquina de estados (F-6)
# ─────────────────────────────────────────────────────────────────────────────
class TestThesisStateMachine(Phase1Base):

    def test_matrix_matches_business_rules(self):
        self.assertEqual(
            {s: set(t) for s, t in ALLOWED_TRANSITIONS.items()},
            {
                'REGISTRADO': {'EN_REVISION', 'RECHAZADO'},
                'EN_REVISION': {'OBSERVADO', 'APROBADO', 'RECHAZADO'},
                'OBSERVADO': {'EN_REVISION', 'APROBADO', 'RECHAZADO'},
                'APROBADO': {'SUSTENTADO'},
                'RECHAZADO': set(),
                'SUSTENTADO': set(),
            },
        )

    def test_allowed_transition_applies(self):
        ThesisStateMachine.transition(self.thesis, 'OBSERVADO')
        self.assertEqual(self.thesis.status, 'OBSERVADO')

    def test_rejected_transition_raises(self):
        self.thesis.status = 'REGISTRADO'
        db.session.commit()
        with self.assertRaises(ThesisStateError):
            ThesisStateMachine.transition(self.thesis, 'APROBADO')
        self.assertEqual(self.thesis.status, 'REGISTRADO', 'No debe mutar el estado')

    def test_terminal_states_have_no_exit(self):
        for terminal in ('RECHAZADO', 'SUSTENTADO'):
            self.thesis.status = terminal
            db.session.commit()
            for target in ('REGISTRADO', 'EN_REVISION', 'OBSERVADO', 'APROBADO'):
                with self.assertRaises(ThesisStateError):
                    ThesisStateMachine.transition(self.thesis, target)

    def test_unknown_status_is_rejected(self):
        with self.assertRaises(ThesisStateError):
            ThesisStateMachine.transition(self.thesis, 'FIRMADO')

    def test_normalizes_lowercase_and_spaces(self):
        ThesisStateMachine.transition(self.thesis, '  aprobado ')
        self.assertEqual(self.thesis.status, 'APROBADO')

    def test_approval_sets_approval_date(self):
        ThesisStateMachine.transition(self.thesis, 'APROBADO')
        self.assertIsNotNone(self.thesis.approval_date)

    def test_can_transition_does_not_raise(self):
        self.assertTrue(ThesisStateMachine.can_transition(self.thesis, 'APROBADO'))
        self.assertFalse(ThesisStateMachine.can_transition(self.thesis, 'SUSTENTADO'))


class TestEvaluationStateIntegration(Phase1Base):

    def test_complete_with_expired_due_date_is_blocked(self):
        """Regresión F-1: no se admiten dictámenes fuera de plazo."""
        _, evaluation = self.make_jury(due_date=_hoy() - timedelta(days=1))
        result, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
        self.assertIsNone(result)
        self.assertIn('plazo', error.lower())
        db.session.refresh(evaluation)
        self.assertEqual(evaluation.status, 'PENDIENTE')

    def test_complete_within_deadline_is_accepted(self):
        jury, evaluation = self.make_jury(due_date=_hoy() + timedelta(days=3))
        self.make_signed_report(jury, evaluation)
        result, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
        self.assertIsNone(error)
        self.assertEqual(result.status, 'APROBADO')

    def test_complete_without_signed_report_is_blocked(self):
        _, evaluation = self.make_jury(due_date=_hoy() + timedelta(days=3))
        result, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
        self.assertIsNone(result)
        self.assertIn('informe firmado', error.lower())

    def test_draft_observation_does_not_close_evaluation_or_change_thesis(self):
        _, evaluation = self.make_jury(due_date=_hoy() + timedelta(days=5))
        EvaluationService.add_observation(evaluation.id, 'Corregir la metodología', 12)
        db.session.refresh(self.thesis)
        self.assertEqual(self.thesis.status, 'EN_REVISION')
        self.assertEqual(evaluation.status, 'EN_CURSO')
        self.assertIsNone(evaluation.completed_date)

    def test_last_approval_closes_the_expediente(self):
        self.thesis.current_stage = 'SUSTENTACION'
        db.session.commit()
        for teacher, role in ((self.other_teacher, 'VOCAL'), (self.teacher, 'SECRETARIO')):
            jury, evaluation = self.make_jury(
                teacher=teacher, role=role, eval_stage='SUSTENTACION',
                due_date=_hoy() + timedelta(days=5),
            )
            self.make_signed_report(jury, evaluation)
            result, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
            self.assertIsNone(error, error)
            self.assertIsNotNone(result)
        db.session.refresh(self.thesis)
        self.assertEqual(self.thesis.status, 'APROBADO')
        self.assertIsNotNone(self.thesis.approval_date)

    def test_rejection_after_model_validation(self):
        _, evaluation = self.make_jury(due_date=_hoy() - timedelta(days=2))
        result, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
        self.assertIsNone(result)
        self.assertIsNotNone(error)

    def test_complete_on_closed_thesis_is_blocked(self):
        _, evaluation = self.make_jury(due_date=_hoy() + timedelta(days=3))
        evaluation_id = evaluation.id
        # APROBADO aún admite SUSTENTADO: el estado terminal es RECHAZADO.
        self.thesis.status = 'RECHAZADO'
        db.session.commit()
        result, error = EvaluationService.complete_evaluation(evaluation_id, 'APROBADO')
        self.assertIsNone(result)
        self.assertIn('dictaminado', error.lower())

    def test_start_evaluation_blocked_when_overdue(self):
        _, evaluation = self.make_jury(due_date=_hoy() - timedelta(days=1))
        result, error = EvaluationService.start_evaluation(evaluation.id)
        self.assertIsNone(result)
        self.assertIn('venció', error.lower())


class TestJuryLifecycle(Phase1Base):

    def test_assign_jury_on_closed_thesis_is_rejected(self):
        self.thesis.status = 'APROBADO'
        db.session.commit()
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json={'juries': [{'teacher_id': self.teacher.id, 'role': 'PRESIDENTE'}]},
            headers=_auth(token),
        )
        self.assertIn(resp.status_code, (400, 409))

    def test_accept_jury_on_closed_thesis_is_conflict(self):
        jury, _ = self.make_jury()
        self.thesis.status = 'RECHAZADO'
        db.session.commit()
        token = self.token_for(self.teacher_user, 'JURADO')
        resp = self.client.post(f'/api/juries/{jury.id}/accept', headers=_auth(token))
        self.assertEqual(resp.status_code, 409)

    def test_accept_jury_does_not_require_acceptance_file(self):
        jury, _ = self.make_jury()
        token = self.token_for(self.teacher_user, 'DOCENTE')
        resp = self.client.post(f'/api/juries/{jury.id}/accept', headers=_auth(token))
        self.assertEqual(resp.status_code, 200, resp.get_json())
        self.assertEqual(resp.get_json()['status'], 'ACEPTADO')
        self.assertIsNone(resp.get_json().get('acceptance_document'))

    def test_reject_jury_releases_pending_evaluation(self):
        jury, evaluation = self.make_jury()
        token = self.token_for(self.teacher_user, 'JURADO')
        evaluation_id = evaluation.id
        resp = self.client.post(f'/api/juries/{jury.id}/reject', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)
        db.session.expire_all()
        self.assertIsNone(Evaluation.query.get(evaluation_id))

    def test_default_due_datetime_is_in_the_future(self):
        self.assertGreater(default_due_datetime(), _hoy())


# ─────────────────────────────────────────────────────────────────────────────
# TAREA 3 · Aislamiento de permisos (C-2)
# ─────────────────────────────────────────────────────────────────────────────
class TestUserEndpointIsolation(Phase1Base):

    def test_secretaria_cannot_list_all_users(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get('/api/users/', headers=_auth(token))
        self.assertEqual(resp.status_code, 403)

    def test_secretaria_cannot_read_single_user(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get(f'/api/users/{self.admin_user.id}', headers=_auth(token))
        self.assertEqual(resp.status_code, 403)

    def test_secretaria_cannot_list_roles(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get('/api/users/roles', headers=_auth(token))
        self.assertEqual(resp.status_code, 403)

    def test_secretaria_cannot_create_users(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.post('/api/users/', json={
            'email': 'escalada@unheval.edu.pe',
            'password': 'Passw0rd123',
            'first_name': 'E',
            'last_name': 'S',
            'role_id': 1,
        }, headers=_auth(token))
        self.assertEqual(resp.status_code, 403)

    def test_admin_can_list_users(self):
        token = self.token_for(self.admin_user, 'ADMINISTRADOR')
        resp = self.client.get('/api/users/', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)
        self.assertGreaterEqual(len(resp.get_json()), 4)

    def test_admin_can_create_tesista_and_open_its_flow(self):
        tesista_role = Role.query.filter_by(name='TESISTA').one()
        token = self.token_for(self.admin_user, 'ADMINISTRADOR')

        resp = self.client.post('/api/users/', json={
            'email': 'nuevo.tesista@unheval.edu.pe',
            'password': 'Passw0rd123',
            'first_name': 'Nuevo',
            'last_name': 'Tesista',
            'role_id': tesista_role.id,
            'student_code': 'LEGACY001',
        }, headers=_auth(token))

        self.assertEqual(resp.status_code, 201, resp.get_json())
        user = db.session.get(User, resp.get_json()['user_id'])
        student = Student.query.filter_by(user_id=user.id).one()
        self.assertEqual(user.role_id, tesista_role.id)
        self.assertEqual(student.student_code, 'LEGACY001')
        access_token = self.token_for(user, 'TESISTA')
        flow = self.client.get('/api/stages/my/flow', headers=_auth(access_token))
        self.assertEqual(flow.status_code, 200, flow.get_json())
        users = self.client.get('/api/users/', headers=_auth(token)).get_json()
        created = next(row for row in users if row['id'] == user.id)
        self.assertEqual(created['role'], 'TESISTA')

    def test_secretaria_students_view_is_operational_only(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get('/api/users/students', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)
        rows = resp.get_json()
        self.assertTrue(rows)
        forbidden = {'password', 'password_hash', 'failed_attempts', 'locked_until',
                     'suspended', 'retry_after', 'role_id'}
        for row in rows:
            self.assertFalse(forbidden & set(row), f'Campos sensibles expuestos: {row}')

    def test_secretaria_teachers_view_is_operational_only(self):
        token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get('/api/users/teachers', headers=_auth(token))
        self.assertEqual(resp.status_code, 200)
        rows = resp.get_json()
        self.assertTrue(rows)
        forbidden = {'password', 'password_hash', 'failed_attempts', 'locked_until'}
        for row in rows:
            self.assertFalse(forbidden & set(row))

    def test_student_cannot_read_teachers_directory(self):
        token = self.token_for(self.owner_user, 'TESISTA')
        resp = self.client.get('/api/users/teachers', headers=_auth(token))
        self.assertEqual(resp.status_code, 403)


if __name__ == '__main__':
    unittest.main()
