"""Observaciones preliminares y dictamen final; siempre con BD SQLite temporal."""
from datetime import datetime, timedelta

from backend.extensions import db
from backend.models.evaluation import Evaluation
from backend.models.notification import Notification
from backend.models.observation import Observation
from backend.models.thesis_stage import ThesisStage
from backend.services.evaluation_service import EvaluationService
from backend.tests.test_phase1_fixes import Phase1Base
from backend.tests.test_security import _auth


class TestJuryObservationDrafts(Phase1Base):
    def setUp(self):
        super().setUp()
        self.jury, self.evaluation = self.make_jury()
        self.stage = ThesisStage(
            thesis_id=self.thesis.id, code='PROYECTO', name='Proyecto',
            order_index=1, status='en_revision',
            submitted_at=datetime.utcnow() - timedelta(minutes=1),
        )
        db.session.add(self.stage)
        db.session.commit()
        self.headers = _auth(self.token_for(self.teacher_user, 'JURADO'))
        self.url = f'/api/evaluations/{self.evaluation.id}/observations'

    def add(self, text='Precisar la metodología'):
        return self.client.post(
            self.url, json={'description': text, 'page_number': 12}, headers=self.headers,
        )

    def remove(self, observation_id, headers=None, evaluation_id=None):
        return self.client.delete(
            f'/api/evaluations/{evaluation_id or self.evaluation.id}/observations/{observation_id}',
            headers=headers or self.headers,
        )

    def test_multiple_drafts_do_not_close_or_notify_prematurely(self):
        old_status = self.thesis.status
        old_stage_status = self.thesis.stage_status
        old_due = self.evaluation.due_date
        for detail in ('Precisar objetivos', 'Precisar muestra'):
            response = self.add(detail)
            self.assertEqual(response.status_code, 201, response.get_json())
            self.assertTrue(response.get_json()['can_delete'])
        db.session.refresh(self.evaluation)
        db.session.refresh(self.thesis)
        self.assertEqual(self.evaluation.status, 'EN_CURSO')
        self.assertIsNone(self.evaluation.completed_date)
        self.assertEqual(self.evaluation.due_date, old_due)
        self.assertEqual(self.thesis.status, old_status)
        self.assertEqual(self.thesis.stage_status, old_stage_status)
        self.assertEqual(self.stage.status, 'en_revision')
        self.assertEqual(Observation.query.count(), 2)
        self.assertEqual(Notification.query.count(), 0)

    def test_invalid_description_or_coordinates_are_rejected_without_inserting(self):
        for payload in (
            {'description': 15}, {'description': '   '},
            {'description': 'Detalle', 'page_number': -1},
            {'description': 'Detalle', 'page_number': 1.5},
            {'description': 'Detalle', 'line_number': True},
        ):
            with self.subTest(payload=payload):
                response = self.client.post(self.url, json=payload, headers=self.headers)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(Observation.query.count(), 0)

    def test_multiple_notes_can_be_followed_by_observed_dictamen(self):
        self.assertEqual(self.add('Primera').status_code, 201)
        self.assertEqual(self.add('Segunda').status_code, 201)
        response = self.client.post(
            f'/api/evaluations/{self.evaluation.id}/complete',
            json={'result': 'OBSERVADO'}, headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        db.session.refresh(self.evaluation)
        self.assertEqual(self.evaluation.status, 'OBSERVADO')
        self.assertIsNotNone(self.evaluation.completed_date)
        self.assertEqual(self.stage.status, 'observado_secretaria')
        self.assertGreater(Notification.query.count(), 0)

    def test_full_terna_waits_for_final_dictamen_not_notes(self):
        second_jury, second = self.make_jury(teacher=self.other_teacher, role='SECRETARIO')
        third_user = self.make_user('vocal@unheval.edu.pe', 'JURADO')
        third_teacher = self.make_teacher(third_user)
        third_jury, third = self.make_jury(teacher=third_teacher, role='VOCAL')
        for jury, evaluation in ((second_jury, second), (third_jury, third)):
            self.make_signed_report(jury, evaluation)
            value, error = EvaluationService.complete_evaluation(evaluation.id, 'APROBADO')
            self.assertIsNone(error)
            self.assertIsNotNone(value)
        response = self.add()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.stage.status, 'en_revision')
        response = self.client.post(
            f'/api/evaluations/{self.evaluation.id}/complete',
            json={'result': 'OBSERVADO'}, headers=self.headers,
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        db.session.refresh(self.stage)
        self.assertEqual(self.stage.status, 'observado_secretaria')

    def test_notes_do_not_bypass_signed_report_for_approval(self):
        self.add()
        response = self.client.post(
            f'/api/evaluations/{self.evaluation.id}/complete',
            json={'result': 'APROBADO'}, headers=self.headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.evaluation.status, 'EN_CURSO')
        self.make_signed_report(self.jury, self.evaluation)
        value, error = EvaluationService.complete_evaluation(self.evaluation.id, 'APROBADO')
        self.assertIsNone(error)
        self.assertEqual(value.status, 'APROBADO')

    def test_owner_removes_draft_and_reload_confirms_persistence(self):
        response = self.add()
        observation_id = response.get_json()['observation_id']
        response = self.client.get(
            f'/api/observations/evaluation/{self.evaluation.id}', headers=self.headers,
        )
        self.assertTrue(response.get_json()[0]['can_delete'])
        self.assertEqual(self.remove(observation_id).status_code, 200)
        response = self.client.get(
            f'/api/observations/evaluation/{self.evaluation.id}', headers=self.headers,
        )
        self.assertEqual(response.get_json(), [])
        self.assertIsNone(db.session.get(Observation, observation_id))

    def test_other_jury_and_student_cannot_remove(self):
        observation_id = self.add().get_json()['observation_id']
        for user, role in ((self.other_teacher_user, 'JURADO'), (self.owner_user, 'TESISTA')):
            response = self.remove(observation_id, _auth(self.token_for(user, role)))
            self.assertEqual(response.status_code, 403)
        self.assertIsNotNone(db.session.get(Observation, observation_id))

    def test_student_cannot_receive_delete_permission(self):
        self.add()
        response = self.client.get(
            f'/api/observations/evaluation/{self.evaluation.id}',
            headers=_auth(self.token_for(self.owner_user, 'TESISTA')),
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()[0]['can_delete'])

    def test_cannot_remove_from_another_evaluation(self):
        _, other = self.make_jury(teacher=self.other_teacher, role='VOCAL')
        obs = Observation(
            evaluation_id=other.id, eval_stage='PROYECTO', description='De otro jurado',
        )
        db.session.add(obs)
        db.session.commit()
        response = self.remove(obs.id)
        self.assertEqual(response.status_code, 404)
        self.assertIsNotNone(db.session.get(Observation, obs.id))

    def test_finalized_observed_evaluation_cannot_add_or_remove(self):
        observation_id = self.add().get_json()['observation_id']
        self.evaluation.status = 'OBSERVADO'
        self.evaluation.completed_date = datetime.utcnow()
        db.session.commit()
        self.assertEqual(self.add('No permitido').status_code, 400)
        self.assertEqual(self.remove(observation_id).status_code, 409)
        self.assertIsNotNone(db.session.get(Observation, observation_id))

    def test_legacy_observed_record_is_not_silently_reopened(self):
        self.evaluation.status = 'OBSERVADO'
        self.evaluation.completed_date = None
        db.session.commit()
        self.assertEqual(self.add().status_code, 400)
        db.session.refresh(self.evaluation)
        self.assertEqual(self.evaluation.status, 'OBSERVADO')

    def test_expired_evaluation_cannot_add_or_remove(self):
        observation_id = self.add().get_json()['observation_id']
        self.evaluation.due_date = datetime.utcnow() - timedelta(seconds=1)
        db.session.commit()
        self.assertEqual(self.add().status_code, 400)
        self.assertEqual(self.remove(observation_id).status_code, 409)
        self.assertIsNotNone(db.session.get(Observation, observation_id))

    def test_previous_stage_notes_cannot_be_changed(self):
        observation_id = self.add().get_json()['observation_id']
        self.thesis.current_stage = 'BORRADOR'
        db.session.commit()
        self.assertEqual(self.add().status_code, 400)
        self.assertEqual(self.remove(observation_id).status_code, 409)

    def test_previous_cycle_history_is_not_deleted_after_reset(self):
        observation_id = self.add().get_json()['observation_id']
        self.evaluation.start_date = datetime.utcnow() + timedelta(seconds=1)
        self.evaluation.status = 'PENDIENTE'
        db.session.commit()
        response = self.remove(observation_id)
        self.assertEqual(response.status_code, 409)
        self.assertIsNotNone(db.session.get(Observation, observation_id))
        response = self.client.get(
            f'/api/observations/evaluation/{self.evaluation.id}', headers=self.headers,
        )
        self.assertFalse(response.get_json()[0]['can_delete'])

    def test_resolved_observation_is_not_deleted(self):
        observation_id = self.add().get_json()['observation_id']
        obs = db.session.get(Observation, observation_id)
        obs.status = 'RESUELTA'
        db.session.commit()
        self.assertEqual(self.remove(observation_id).status_code, 409)

    def test_reserve_cannot_remove_preliminary_notes(self):
        observation_id = self.add().get_json()['observation_id']
        self.jury.role = 'ACCESITARIO'
        self.jury.status = 'EN_RESERVA'
        db.session.commit()
        self.assertEqual(self.remove(observation_id).status_code, 403)

    def test_completed_date_protects_record_even_if_status_is_open(self):
        observation_id = self.add().get_json()['observation_id']
        self.evaluation.completed_date = datetime.utcnow()
        db.session.commit()
        self.assertEqual(self.add().status_code, 400)
        self.assertEqual(self.remove(observation_id).status_code, 409)

    def test_service_supports_notes_before_dictamen_in_each_phase(self):
        for phase in ('PROYECTO', 'BORRADOR', 'SUSTENTACION'):
            with self.subTest(phase=phase):
                self.thesis.current_stage = phase
                self.evaluation.eval_stage = phase
                self.evaluation.status = 'PENDIENTE'
                self.evaluation.completed_date = None
                db.session.commit()
                obs, error = EvaluationService.add_observation(self.evaluation.id, f'Nota de {phase}')
                self.assertIsNone(error)
                self.assertEqual(obs.eval_stage, phase)
                self.assertEqual(self.evaluation.status, 'EN_CURSO')
