"""Pruebas del visor de documentos (integración SDLC, sobre SQLite).

Verifica: validación de formatos, inferencia de tipo, mimetypes, subida vía
DocumentService (Word/ZIP), listado de contenido de carpetas .zip y los
endpoints HTTP del módulo de documentos con un token de ADMINISTRADOR.
"""
import io
import os
import sys
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401 (fuerza SQLite)

from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.document import Document  # noqa: E402
from backend.services.document_service import DocumentService, UPLOAD_FOLDER  # noqa: E402
from backend.utils.validators import validate_document_file, get_extension  # noqa: E402
from flask_jwt_extended import create_access_token  # noqa: E402


def build_docx_bytes(text='Contenido de prueba de la tesis en Word.'):
    """Construye un .docx mínimo válido (ZIP con word/document.xml)."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
        z.writestr('word/document.xml',
                   f'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:body></w:document>')
    buf.seek(0)
    return buf


def build_zip_bytes():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('capitulo1.docx', 'x' * 120)
        z.writestr('anexo_a.pdf', 'y' * 2048)
        z.writestr('datos/encuesta.xlsx', 'z' * 512)
    buf.seek(0)
    return buf


class FakeFile:
    """Archiivo simulado cuyo save() escribe en el filesystem (como en production)."""
    def __init__(self, filename, data):
        self.filename = filename
        self._data = data

    def save(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f:
            f.write(self._data.getvalue())


class DocumentViewerTest(unittest.TestCase):
    app = None

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def setUp(self):
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()
        self._created_files = []
        self._seed()
        db.session.commit()

    def tearDown(self):
        # Levanta los archivos creados por el servicio (si aún existen)
        for path in self._created_files:
            full = os.path.join(UPLOAD_FOLDER, path)
            for _ in range(5):
                try:
                    if os.path.exists(full):
                        os.remove(full)
                    break
                except PermissionError:
                    import time
                    time.sleep(0.3)
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ── Fábricas ─────────────────────────────────────────────────────
    def _seed(self):
        role_admin = Role(name='ADMINISTRADOR', description='x')
        role_stud = Role(name='ESTUDIANTE', description='x')
        db.session.add_all([role_admin, role_stud])
        db.session.flush()
        admin = User(
            email='admin@unheval.edu.pe',
            first_name='Admin',
            last_name='Sistema',
            role_id=role_admin.id,
            is_active=True,
        )
        admin.set_password('Passw0rd123')
        db.session.add(admin)
        db.session.flush()
        self.admin = admin
        self.student_user = User(
            email='visitor@unheval.edu.pe',
            first_name='Estudiante',
            last_name='Visor',
            role_id=role_stud.id,
            is_active=True,
        )
        self.student_user.set_password('Passw0rd123')
        db.session.add(self.student_user)
        db.session.flush()
        self.student = Student(
            user_id=self.student_user.id,
            student_code='20204444',
            faculty='Ingeniería',
            school='Ingeniería de Sistemas',
        )
        db.session.add(self.student)
        db.session.flush()
        self.thesis = Thesis(title='PRUEBA VISOR', student_id=self.student.id,
                             status='REGISTRADO')
        db.session.add(self.thesis)
        db.session.flush()

    def _admin_headers(self):
        token = create_access_token(
            identity=str(self.admin.id),
            additional_claims={'role': 'ADMINISTRADOR'},
        )
        return {'Authorization': f'Bearer {token}'}

    # ── Tests ────────────────────────────────────────────────────────
    def test_format_validators(self):
        self.assertTrue(validate_document_file('tesis.docx'))
        self.assertTrue(validate_document_file('carpeta.zip'))
        self.assertTrue(validate_document_file('tesis.pdf'))
        self.assertFalse(validate_document_file('virus.exe'))
        self.assertEqual(get_extension('tesis.docx'), 'docx')
        self.assertEqual(get_extension('carpeta.zip'), 'zip')

    def test_infer_doc_type(self):
        self.assertEqual(DocumentService.infer_doc_type('tesis.docx'), 'WORD_TESIS')
        self.assertEqual(DocumentService.infer_doc_type('carpeta.zip'), 'CARPETA_ADJUNTOS')
        self.assertEqual(DocumentService.infer_doc_type('tesis.pdf'), 'PDF_TESIS')

    def test_mimetypes(self):
        self.assertTrue(DocumentService.get_mimetype('a.docx').endswith('wordprocessingml.document'))
        self.assertEqual(DocumentService.get_mimetype('a.zip'), 'application/zip')
        self.assertEqual(DocumentService.get_mimetype('a.pdf'), 'application/pdf')

    def test_upload_docx_zip_and_list_contents(self):
        docx_doc, err = DocumentService.upload(
            self.thesis.id, FakeFile('prueba.docx', build_docx_bytes()), 'Prueba Word', None)
        self.assertIsNone(err)
        self.assertIsNotNone(docx_doc)
        self.assertEqual(docx_doc.type, 'WORD_TESIS')
        self.assertTrue(docx_doc.file_hash)
        self._created_files.append(docx_doc.file_path)

        zip_doc, err = DocumentService.upload(
            self.thesis.id, FakeFile('adjuntos.zip', build_zip_bytes()), 'Carpeta Adjuntos', None)
        self.assertIsNone(err)
        self.assertEqual(zip_doc.type, 'CARPETA_ADJUNTOS')
        self._created_files.append(zip_doc.file_path)

        entries, err = DocumentService.list_zip_contents(zip_doc.id)
        self.assertIsNone(err)
        names = sorted(e['name'] for e in entries)
        self.assertEqual(names, ['anexo_a.pdf', 'capitulo1.docx', 'datos/encuesta.xlsx'])

    def test_file_and_contents_endpoints(self):
        headers = self._admin_headers()
        docx_doc, _ = DocumentService.upload(
            self.thesis.id, FakeFile('prueba.docx', build_docx_bytes()), 'Prueba Word', None)
        self._created_files.append(docx_doc.file_path)
        zip_doc, _ = DocumentService.upload(
            self.thesis.id, FakeFile('adjuntos.zip', build_zip_bytes()), 'Carpeta Adjuntos', None)
        self._created_files.append(zip_doc.file_path)
        db.session.commit()

        r_file = self.client.get(f'/api/documents/file/{zip_doc.id}', headers=headers)
        self.assertEqual(r_file.status_code, 200)
        self.assertEqual(r_file.mimetype, 'application/zip')

        r_cont = self.client.get(f'/api/documents/contents/{zip_doc.id}', headers=headers)
        self.assertEqual(r_cont.status_code, 200)
        self.assertEqual(r_cont.get_json()['total'], 3)

        r_docx = self.client.get(f'/api/documents/file/{docx_doc.id}', headers=headers)
        self.assertEqual(r_docx.status_code, 200)

        r_detail = self.client.get(f'/api/theses/{self.thesis.id}', headers=headers)
        self.assertEqual(r_detail.status_code, 200)
        docs = r_detail.get_json().get('documents', [])
        self.assertGreater(len(docs), 0)
        self.assertTrue(all(('extension' in d and 'is_office' in d and 'is_folder' in d)
                            for d in docs))


if __name__ == '__main__':
    unittest.main()


def tearDownModule():
    app = DocumentViewerTest.app
    if app is not None:
        with app.app_context():
            try:
                app.extensions['sqlalchemy'].engines[None].dispose()
            except Exception:
                pass