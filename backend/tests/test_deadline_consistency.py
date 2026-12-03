"""Vencimientos persistidos y semáforos por fase, sobre SQLite temporal."""
from datetime import datetime, timedelta
from unittest.mock import patch

from backend.extensions import db
from backend.models.evaluation import Evaluation
from backend.models.holiday import Holiday
from backend.models.thesis_stage import ThesisStage
from backend.services.business_days_service import BusinessDaysService
from backend.services.deadline_service import DeadlineService
from backend.services.evaluation_service import EvaluationService
from backend.services.stage_flow_service import StageFlowService
from backend.tests.test_phase1_fixes import Phase1Base
from backend.tests.test_security import _auth


class TestDeadlineConsistency(Phase1Base):
    def setUp(self):
        super().setUp()
        self.now = datetime(2026, 12, 2, 12, 0)
        self.jury, self.evaluation = self.make_jury(due_date=self.now + timedelta(days=21))
        self.evaluation.start_date = self.now - timedelta(days=3)
        self.stage = ThesisStage(
            thesis_id=self.thesis.id, code='PROYECTO', name='Proyecto',
            order_index=1, status='en_revision', submitted_at=self.now - timedelta(days=2),
        )
        self.thesis.current_stage = 'PROYECTO'
        self.thesis.stage_status = 'EN_REVISION'
        db.session.add(self.stage)
        db.session.commit()

    def test_due_date_is_authoritative_not_start_date(self):
        expected = self.evaluation.due_date
        self.evaluation.start_date = self.now - timedelta(days=300)
        db.session.commit()
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertEqual(info['due_datetime'], expected.strftime('%Y-%m-%d %H:%M'))
        self.assertFalse(info['is_overdue'])
        self.assertEqual(self.evaluation.due_date, expected)

    def test_starting_does_not_move_start_or_due(self):
        original = self.evaluation.start_date, self.evaluation.due_date
        _, error = EvaluationService.start_evaluation(self.evaluation.id)
        self.assertIsNone(error)
        self.assertEqual((self.evaluation.start_date, self.evaluation.due_date), original)

    def test_zero_remaining_can_mean_due_today_not_overdue(self):
        self.evaluation.due_date = self.now + timedelta(hours=5)
        db.session.commit()
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertEqual(info['remaining_days'], 0)
        self.assertTrue(info['is_due_today'])
        self.assertFalse(info['is_overdue'])
        self.assertEqual(info['state'], 'POR_VENCER')
        self.assertFalse(EvaluationService.is_overdue(self.evaluation, now=self.now))

    def test_same_date_after_exact_deadline_is_overdue_even_without_business_day_delay(self):
        self.evaluation.due_date = self.now - timedelta(seconds=1)
        db.session.commit()
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertTrue(info['is_overdue'])
        self.assertEqual(info['state'], 'VENCIDO')
        self.assertEqual(info['overdue_days'], 0)
        self.assertFalse(info['is_due_today'])
        self.assertTrue(EvaluationService.is_overdue(self.evaluation, now=self.now))

    def test_at_exact_deadline_still_matches_backend_greater_than_rule(self):
        self.evaluation.due_date = self.now
        db.session.commit()
        self.assertFalse(DeadlineService.review_deadline(self.thesis, now=self.now)['is_overdue'])
        self.assertFalse(EvaluationService.is_overdue(self.evaluation, now=self.now))

    def test_zero_business_days_before_weekend_due_date_is_not_due_today(self):
        info = BusinessDaysService.deadline_status(
            datetime(2026, 12, 6, 23, 59), datetime(2026, 12, 4, 12),
        )
        self.assertEqual(info['remaining_days'], 0)
        self.assertFalse(info['is_due_today'])
        self.assertFalse(info['is_overdue'])

    def test_holidays_and_weekends_are_excluded(self):
        db.session.add(Holiday(date=datetime(2026, 12, 7).date(), description='Feriado de prueba'))
        db.session.commit()
        info = BusinessDaysService.deadline_status(
            datetime(2026, 12, 8, 23, 59), datetime(2026, 12, 4, 12),
        )
        self.assertEqual(info['remaining_days'], 1)
        self.assertEqual(
            BusinessDaysService.calculate_due_date(datetime(2026, 12, 4).date(), 1),
            datetime(2026, 12, 8).date(),
        )

    def test_no_evaluations_is_no_deadline(self):
        db.session.delete(self.evaluation)
        db.session.commit()
        self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))

    def test_before_submission_or_awaiting_secretaria_is_no_review_deadline(self):
        for state in ('en_proceso', 'pendiente', 'pendiente_secretaria', 'observado', 'observado_secretaria', 'completado'):
            with self.subTest(state=state):
                self.stage.status = state
                db.session.commit()
                self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))
        self.stage.status = 'en_revision'
        self.stage.submitted_at = None
        db.session.commit()
        self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))

    def test_completed_jury_does_not_make_remaining_jury_overdue(self):
        self.evaluation.status = 'APROBADO'
        self.evaluation.completed_date = self.now - timedelta(days=1)
        self.evaluation.due_date = self.now - timedelta(days=5)
        _, pending = self.make_jury(
            teacher=self.other_teacher, role='SECRETARIO', due_date=self.now + timedelta(days=3),
        )
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertFalse(info['is_overdue'])
        self.assertEqual(info['due_datetime'], pending.due_date.strftime('%Y-%m-%d %H:%M'))
        self.assertEqual(info['pending_evaluations'], 1)

    def test_finished_phase_has_no_active_review_deadline(self):
        self.evaluation.status = 'OBSERVADO'
        self.evaluation.completed_date = self.now
        db.session.commit()
        self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))

    def test_reserve_evaluation_never_creates_deadline_or_overdue_alert(self):
        self.jury.role = 'ACCESITARIO'
        self.jury.status = 'EN_RESERVA'
        self.evaluation.due_date = self.now - timedelta(days=20)
        db.session.commit()
        self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))
        self.assertEqual(DeadlineService.overdue_evaluations(self.now), [])

    def test_old_phase_does_not_leak_into_draft(self):
        self.evaluation.due_date = self.now - timedelta(days=20)
        self.thesis.current_stage = 'BORRADOR'
        draft = ThesisStage(
            thesis_id=self.thesis.id, code='BORRADOR', name='Borrador',
            order_index=2, status='en_revision', submitted_at=self.now,
        )
        evaluation = Evaluation(
            jury_id=self.jury.id, eval_stage='BORRADOR', status='PENDIENTE',
            start_date=self.now, due_date=self.now + timedelta(days=15),
        )
        db.session.add_all([draft, evaluation])
        db.session.commit()
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertEqual(info['stage'], 'BORRADOR')
        self.assertFalse(info['is_overdue'])
        self.assertIsNone(DeadlineService.review_deadline(self.thesis, 'PROYECTO', self.now))
        self.assertEqual(DeadlineService.overdue_evaluations(self.now), [])

    def test_sustentacion_can_have_deadline_when_global_status_is_approved(self):
        self.thesis.status = 'APROBADO'
        self.thesis.current_stage = 'SUSTENTACION'
        self.stage.code = 'SUSTENTACION'
        self.stage.order_index = 3
        self.evaluation.eval_stage = 'SUSTENTACION'
        db.session.commit()
        info = DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertIsNotNone(info)
        self.assertEqual(info['plazo_dias_habiles'], 15)
        for status in ('SUSTENTADO', 'RECHAZADO'):
            self.thesis.status = status
            db.session.commit()
            self.assertIsNone(DeadlineService.review_deadline(self.thesis, now=self.now))

    def test_list_detail_flow_reports_and_overdue_alert_use_same_deadline(self):
        self.evaluation.due_date = self.now - timedelta(hours=1)
        db.session.commit()
        headers = _auth(self.token_for(self.staff_user, 'SECRETARIA'))
        with patch('backend.services.deadline_service.datetime') as clock:
            clock.utcnow.return_value = self.now
            listing = self.client.get('/api/theses/', headers=headers).get_json()
            detail = self.client.get(f'/api/theses/{self.thesis.id}', headers=headers).get_json()
            report = self.client.get('/api/reports/traffic-light', headers=headers).get_json()
            stage = StageFlowService._stage_deadline(self.thesis, 'PROYECTO')
            actual = next(t for t in listing if t['id'] == self.thesis.id)['traffic_light']
            self.assertEqual(actual, detail['traffic_light'])
            self.assertEqual(actual, next(t for t in report if t['id'] == self.thesis.id)['traffic_light'])
            self.assertEqual(actual, stage)
            overdue = self.client.get('/api/evaluations/overdue', headers=headers).get_json()
            overview = self.client.get('/api/reports/overview', headers=headers).get_json()
            kpis_response = self.client.get('/api/reports/posgrado-kpis', headers=headers)
            self.assertEqual(kpis_response.status_code, 200)
            kpis = kpis_response.get_json()
        self.assertEqual([e['id'] for e in overdue], [self.evaluation.id])
        self.assertEqual(overview['overdue_evaluations'], 1)
        self.assertEqual(kpis['overdue_teachers_count'], 1)
        self.assertEqual(kpis['stages']['1']['overdue'], 1)
        self.assertEqual(actual['state'], 'VENCIDO')

    def test_querying_does_not_create_stages_or_change_dates(self):
        db.session.delete(self.stage)
        db.session.commit()
        original = self.evaluation.start_date, self.evaluation.due_date, self.thesis.current_stage
        DeadlineService.review_deadline(self.thesis, now=self.now)
        self.assertEqual(ThesisStage.query.filter_by(thesis_id=self.thesis.id).count(), 0)
        self.assertEqual(
            (self.evaluation.start_date, self.evaluation.due_date, self.thesis.current_stage), original,
        )
