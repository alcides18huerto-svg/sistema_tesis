"""Regresiones del flujo de accesitarios: reserva, activación y voto."""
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
from backend.models.thesis_stage import ThesisStage  # noqa: E402
from backend.services.evaluation_service import EvaluationService  # noqa: E402
from backend.services.workflow_service import WorkflowService  # noqa: E402
from backend.tests.test_security import TestBase, _auth  # noqa: E402


class TestAccesitarioActivation(TestBase):
    def setUp(self):
        super().setUp()
        self.staff_user = self.make_user('secretaria@unheval.edu.pe', 'SECRETARIA')
        self.student_user = self.make_user('tesista@unheval.edu.pe', 'TESISTA')
        self.student = self.make_student(self.student_user, '20269999')
        self.thesis = self.make_thesis(self.student, 'Tesis con accesitarios')
        self.document = self.make_document(self.thesis)

        self.teachers = []
        for number in range(1, 6):
            user = self.make_user(f'jurado{number}@unheval.edu.pe', 'JURADO')
            self.teachers.append(self.make_teacher(user))

        db.session.commit()
        self.staff_token = self.token_for(self.staff_user, 'SECRETARIA')
        self.reserve_user = self.teachers[3].user
        self.reserve_token = self.token_for(self.reserve_user, 'JURADO')

    def _payload(self):
        return {'juries': [
            {'teacher_id': self.teachers[0].id, 'role': 'PRESIDENTE'},
            {'teacher_id': self.teachers[1].id, 'role': 'SECRETARIO'},
            {'teacher_id': self.teachers[2].id, 'role': 'VOCAL'},
            {'teacher_id': self.teachers[3].id, 'role': 'ACCESITARIO_1'},
            {'teacher_id': self.teachers[4].id, 'role': 'ACCESITARIO_2'},
        ]}

    def _assign(self):
        response = self.client.post(
            f'/api/theses/{self.thesis.id}/assign-jury',
            json=self._payload(),
            headers=_auth(self.staff_token),
        )
        self.assertEqual(response.status_code, 200, response.get_json())

    def test_reserves_are_numbered_and_have_no_evaluation_or_access(self):
        self._assign()
        reserves = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO'
        ).order_by(Jury.reserve_slot).all()
        self.assertEqual(
            [(jury.reserve_slot, jury.status) for jury in reserves],
            [(1, 'EN_RESERVA'), (2, 'EN_RESERVA')],
        )
        self.assertEqual(Evaluation.query.count(), 3)

        self.assertEqual(
            self.client.get(
                f'/api/theses/{self.thesis.id}', headers=_auth(self.reserve_token)
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.get(
                f'/api/documents/thesis/{self.thesis.id}', headers=_auth(self.reserve_token)
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.get(
                f'/api/evaluations/my/thesis/{self.thesis.id}', headers=_auth(self.reserve_token)
            ).status_code,
            403,
        )

    def test_listing_does_not_inherit_previous_stage_evaluation(self):
        """El jurado debe volver a revisar en Borrador, no heredar Proyecto."""
        self._assign()
        self.thesis.current_stage = 'BORRADOR'
        self.thesis.stage_status = 'EN_PROCESO'
        db.session.commit()

        token = self.token_for(self.teachers[0].user, 'JURADO')
        response = self.client.get('/api/theses/', headers=_auth(token))
        self.assertEqual(response.status_code, 200)
        row = next(t for t in response.get_json() if t['id'] == self.thesis.id)
        self.assertIsNone(row['my_evaluation_status'])

    def test_jury_views_only_return_evaluation_for_requested_stage(self):
        self._assign()
        jury = Jury.query.filter_by(thesis_id=self.thesis.id, role='PRESIDENTE').one()
        project = Evaluation.query.filter_by(jury_id=jury.id, eval_stage='PROYECTO').one()
        project.status = 'APROBADO'
        project.completed_date = datetime.utcnow()
        db.session.commit()
        headers = _auth(self.token_for(self.teachers[0].user, 'JURADO'))
        url = f'/api/evaluations/my/thesis/{self.thesis.id}'

        # Aún en Proyecto, abrir Borrador no debe devolver Proyecto aprobado.
        self.assertEqual(self.client.get(url + '?stage=BORRADOR', headers=headers).status_code, 404)
        self.assertEqual(self.client.get(url + '?stage=INVALIDA', headers=headers).status_code, 400)
        self.thesis.current_stage = 'BORRADOR'
        self.thesis.stage_status = 'EN_PROCESO'
        db.session.commit()
        self.assertEqual(self.client.get(url, headers=headers).status_code, 404)
        detail = self.client.get(f'/api/theses/{self.thesis.id}', headers=headers).get_json()
        president = next(j for j in detail['juries'] if j['jury_id'] == jury.id)
        self.assertEqual(president['evaluation_status'], 'PENDIENTE')
        self.assertIsNone(detail['traffic_light'])

        draft = Evaluation(
            jury_id=jury.id, eval_stage='BORRADOR', status='PENDIENTE',
            due_date=datetime.utcnow() + timedelta(days=15),
        )
        db.session.add(draft)
        db.session.commit()
        current = self.client.get(url, headers=headers).get_json()
        self.assertEqual(current['eval_stage'], 'BORRADOR')
        self.assertEqual(current['status'], 'PENDIENTE')
        previous = self.client.get(url + '?stage=PROYECTO', headers=headers).get_json()
        self.assertEqual(previous['status'], 'APROBADO')

    def test_secretaria_document_detail_identifies_stage_without_guessing(self):
        self._assign()
        stages = []
        for order, code in enumerate(('PROYECTO', 'BORRADOR', 'SUSTENTACION'), 1):
            stage = ThesisStage.query.filter_by(thesis_id=self.thesis.id, code=code).first()
            if not stage:
                stage = ThesisStage(thesis_id=self.thesis.id, code=code, name=code, order_index=order)
                db.session.add(stage)
            stages.append(stage)
        db.session.flush()
        for stage in stages:
            db.session.add(Document(
                thesis_id=self.thesis.id, thesis_stage_id=stage.id,
                name=f'{stage.code}.pdf', type='BOLETA_PAGO', file_path='test.pdf',
            ))
        db.session.add(Document(
            thesis_id=self.thesis.id, name='antiguo.pdf', type='PDF_TESIS', file_path='old.pdf',
        ))
        db.session.commit()
        response = self.client.get(f'/api/theses/{self.thesis.id}', headers=_auth(self.staff_token))
        self.assertEqual(response.status_code, 200)
        documents = {d['file_name']: d for d in response.get_json()['documents']}
        for stage in stages:
            doc = documents[f'{stage.code}.pdf']
            self.assertEqual(doc['stage_code'], stage.code)
            self.assertEqual(doc['thesis_stage_id'], stage.id)
        self.assertIsNone(documents['antiguo.pdf']['stage_code'])

    def test_inactive_reserve_cannot_edit_an_erroneously_created_evaluation(self):
        self._assign()
        reserve = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO', reserve_slot=1
        ).one()
        evaluation = Evaluation(
            jury_id=reserve.id,
            eval_stage='PROYECTO',
            status='PENDIENTE',
            start_date=datetime.utcnow(),
            due_date=datetime.utcnow() + timedelta(days=10),
        )
        db.session.add(evaluation)
        db.session.commit()

        response = self.client.post(
            f'/api/evaluations/{evaluation.id}/start',
            headers=_auth(self.reserve_token),
        )
        self.assertEqual(response.status_code, 403)
        db.session.refresh(evaluation)
        self.assertEqual(evaluation.status, 'PENDIENTE')

    def test_activation_grants_access_and_replaces_the_titular_vote(self):
        self._assign()
        titular = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='PRESIDENTE'
        ).one()
        reserve = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO', reserve_slot=1
        ).one()

        activation = self.client.post(
            f'/api/juries/{titular.id}/activate-accesitario',
            json={
                'accesitario_jury_id': reserve.id,
                'reason': 'Inasistencia formal del presidente titular',
            },
            headers=_auth(self.staff_token),
        )
        self.assertEqual(activation.status_code, 200, activation.get_json())

        db.session.expire_all()
        titular = Jury.query.get(titular.id)
        reserve = Jury.query.get(reserve.id)
        self.assertEqual(titular.status, 'INCUMPLIDO')
        self.assertEqual(reserve.status, 'ASIGNADO')
        self.assertEqual(reserve.substituted_role, 'PRESIDENTE')
        self.assertIsNotNone(reserve.activated_at)
        self.assertEqual(reserve.replaces_jury_id, titular.id)

        self.assertEqual(
            self.client.get(
                f'/api/theses/{self.thesis.id}', headers=_auth(self.reserve_token)
            ).status_code,
            200,
        )
        evaluation_response = self.client.get(
            f'/api/evaluations/my/thesis/{self.thesis.id}',
            headers=_auth(self.reserve_token),
        )
        self.assertEqual(evaluation_response.status_code, 200, evaluation_response.get_json())
        self.assertEqual(evaluation_response.get_json()['role'], 'PRESIDENTE')

        voting_ids = {jury.id for jury in EvaluationService.voting_juries(self.thesis.id)}
        self.assertIn(reserve.id, voting_ids)
        self.assertNotIn(titular.id, voting_ids)
        self.assertEqual(len(voting_ids), 3)

    def test_activation_always_requires_a_formal_reason(self):
        self._assign()
        titular = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='PRESIDENTE'
        ).one()
        titular.status = 'RECHAZADO'
        db.session.commit()

        response = self.client.post(
            f'/api/juries/{titular.id}/activate-accesitario',
            json={},
            headers=_auth(self.staff_token),
        )

        self.assertEqual(response.status_code, 400, response.get_json())
        self.assertIn('motivo', response.get_json()['error'].lower())
        reserve = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO', reserve_slot=1
        ).one()
        self.assertEqual(reserve.status, 'EN_RESERVA')

    def test_reserve_cannot_be_promoted_through_direct_reassignment(self):
        self._assign()
        titular = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='PRESIDENTE'
        ).one()
        titular.status = 'RECHAZADO'
        db.session.commit()
        reserve = Jury.query.filter_by(
            thesis_id=self.thesis.id, role='ACCESITARIO', reserve_slot=1
        ).one()

        response = self.client.put(
            f'/api/juries/{titular.id}/reassign',
            json={'teacher_id': reserve.teacher_id},
            headers=_auth(self.staff_token),
        )
        self.assertEqual(response.status_code, 409)
        self.assertIn('accesitario', response.get_json()['error'].lower())

    def test_workflow_requires_exact_active_roles_and_reserve_slots(self):
        self._assign()
        db.session.expire_all()
        self.assertIsNone(WorkflowService._committee_error(self.thesis))

        duplicate_titular = Jury(
            thesis_id=self.thesis.id,
            teacher_id=self.teachers[0].id,
            role='PRESIDENTE',
            status='ASIGNADO',
        )
        db.session.add(duplicate_titular)
        db.session.commit()
        db.session.expire_all()

        error = WorkflowService._committee_error(self.thesis)
        self.assertIn('exactamente un titular', error)

        db.session.delete(duplicate_titular)
        db.session.commit()
        duplicate_reserve = Jury(
            thesis_id=self.thesis.id,
            teacher_id=self.teachers[3].id,
            role='ACCESITARIO',
            reserve_slot=1,
            status='EN_RESERVA',
        )
        db.session.add(duplicate_reserve)
        db.session.commit()
        db.session.expire_all()

        error = WorkflowService._committee_error(self.thesis)
        self.assertIn('exactamente un Accesitario 1', error)


if __name__ == '__main__':
    unittest.main()
