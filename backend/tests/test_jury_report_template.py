"""Pruebas de la plantilla Word del informe y de la subida del PDF del jurado."""
import io
import os
import shutil
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import backend.models  # noqa: E402,F401
from flask_jwt_extended import create_access_token  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.services import document_service  # noqa: E402
import backend.routes.document_routes as document_routes  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.teacher import Teacher  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.jury import Jury  # noqa: E402

PASSWORD = 'Passw0rd123'


def _docx_bytes():
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('[Content_Types].xml', '<Types/>')
        zf.writestr('word/document.xml', '<w:document/>')
    return out.getvalue()


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


class TestJuryReportTemplate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()

        self.roles = {}
        for name in ('ADMINISTRADOR', 'SECRETARIA', 'JURADO', 'TESISTA'):
            role = Role(name=name, description=name)
            db.session.add(role)
            self.roles[name] = role
        db.session.flush()

        self.jury_user = self._user('jury@unheval.edu.pe', 'JURADO')
        self.student_user = self._user('student@unheval.edu.pe', 'TESISTA')
        self.staff_user = self._user('secretaria@unheval.edu.pe', 'SECRETARIA')

        student = Student(user_id=self.student_user.id, student_code='S001',
                          faculty='Psicología', school='Psicología')
        db.session.add(student)
        db.session.flush()

        self.thesis = Thesis(title='Tesis de prueba', student_id=student.id, status='REGISTRADO')
        db.session.add(self.thesis)
        db.session.flush()

        teacher = Teacher(user_id=self.jury_user.id, teacher_code='T0001',
                          department='Psicología', academic_degree='Magister',
                          category='PRINCIPAL')
        db.session.add(teacher)
        db.session.flush()

        self.jury = Jury(thesis_id=self.thesis.id, teacher_id=teacher.id,
                         role='PRESIDENTE', status='ACEPTADO')
        db.session.add(self.jury)
        db.session.commit()

        # Aísla la plantilla para no depender del archivo real del repositorio.
        self._original_folder = document_routes.TEMPLATE_FOLDER
        self._tmp_folder = tempfile.mkdtemp(prefix='tesis_template_test_')
        document_routes.TEMPLATE_FOLDER = self._tmp_folder
        with open(os.path.join(self._tmp_folder, document_service.JURY_REPORT_TEMPLATE), 'wb') as fh:
            fh.write(_docx_bytes())

    def tearDown(self):
        document_routes.TEMPLATE_FOLDER = self._original_folder
        shutil.rmtree(self._tmp_folder, ignore_errors=True)
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def _user(self, email, role_name):
        user = User(email=email, first_name='Nombre', last_name='Apellido',
                    role_id=self.roles[role_name].id, is_active=True)
        user.set_password(PASSWORD)
        db.session.add(user)
        db.session.flush()
        return user

    def _token(self, user, role):
        return create_access_token(identity=str(user.id), additional_claims={'role': role})

    def test_jury_can_download_template(self):
        resp = self.client.get('/api/documents/jury-report-template',
                               headers=_auth(self._token(self.jury_user, 'JURADO')))
        self.assertEqual(resp.status_code, 200, resp.get_json())
        self.assertIn('wordprocessingml.document', resp.headers.get('Content-Type', ''))
        with zipfile.ZipFile(io.BytesIO(resp.data)) as zf:
            self.assertIn('word/document.xml', zf.namelist())

    def test_template_requires_auth_and_denies_student(self):
        self.assertEqual(self.client.get('/api/documents/jury-report-template').status_code, 401)
        resp = self.client.get('/api/documents/jury-report-template',
                               headers=_auth(self._token(self.student_user, 'TESISTA')))
        self.assertEqual(resp.status_code, 403)

    def test_real_template_is_served(self):
        document_routes.TEMPLATE_FOLDER = self._original_folder
        resp = self.client.get('/api/documents/jury-report-template',
                               headers=_auth(self._token(self.jury_user, 'JURADO')))
        self.assertEqual(resp.status_code, 200, resp.get_json())
        with zipfile.ZipFile(io.BytesIO(resp.data)) as zf:
            self.assertIn('word/document.xml', zf.namelist())
            self.assertGreater(len(zf.namelist()), 5)

    def test_template_missing_returns_404(self):
        os.unlink(os.path.join(self._tmp_folder, document_service.JURY_REPORT_TEMPLATE))
        resp = self.client.get('/api/documents/jury-report-template',
                               headers=_auth(self._token(self.jury_user, 'JURADO')))
        self.assertEqual(resp.status_code, 404)

    def test_jury_can_upload_signed_report(self):
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 informe firmado'), 'informe.pdf'),
                'thesis_id': str(self.thesis.id),
                'name': f'Jurado {self.jury.id} PROYECTO - informe.pdf',
                'type': 'INFORME_JURADO',
            },
            content_type='multipart/form-data',
            headers=_auth(self._token(self.jury_user, 'JURADO')),
        )
        self.assertEqual(resp.status_code, 201, resp.get_json())
        self.assertEqual(resp.get_json()['document']['type'], 'INFORME_JURADO')

    def test_jury_cannot_upload_other_document_types(self):
        resp = self.client.post(
            '/api/documents/upload',
            data={
                'file': (io.BytesIO(b'%PDF-1.4 tesis'), 'tesis.pdf'),
                'thesis_id': str(self.thesis.id),
                'name': 'tesis.pdf',
                'type': 'PDF_TESIS',
            },
            content_type='multipart/form-data',
            headers=_auth(self._token(self.jury_user, 'JURADO')),
        )
        self.assertEqual(resp.status_code, 403)


if __name__ == '__main__':
    unittest.main()
