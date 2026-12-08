"""Pruebas de las mejoras de la sección Tesista (solicitudes individuales y grupales).

Cubre:
  * Adjuntos PDF / DOC / DOCX con validación de contenido real.
  * Modalidad individual y grupal (segundo tesista) con integridad.
  * Número de carta en el expediente y en el historial.
  * Validaciones previas al envío (mensajes claros, sin solicitudes duplicadas).
"""
import io
import os
import sys
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401

import backend.models  # noqa: E402,F401
from backend.extensions import db  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.thesis_member import ThesisMember  # noqa: E402
from backend.services.document_service import DocumentService  # noqa: E402
from backend.tests.test_security import TestBase, _auth  # noqa: E402
from backend.utils.validators import (  # noqa: E402
    validate_document_file,
    validate_upload_content,
)


class FakeFile:
    filename = None  # el servicio accede a .filename, no a .name

    def __init__(self, name, stream):
        self.filename = name
        self.name = name
        self.stream = stream

    def save(self, path):
        with open(path, 'wb') as f:
            f.write(self.stream.getvalue())


def pdf_bytes(content=b'%PDF-1.4 contenido de prueba'):
    return io.BytesIO(content)


def docx_bytes(text='Contenido del FUT'):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('[Content_Types].xml',
                   '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')
        z.writestr('word/document.xml',
                   f'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:body></w:document>')
    buf.seek(0)
    return buf


def doc_bytes():
    # Cabecera OLE2 de un .doc binario real.
    return io.BytesIO(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1' + b'\x00' * 64)


class RequestDocsBase(TestBase):

    def setUp(self):
        super().setUp()
        self.owner_user = self.make_user('tesista@unheval.edu.pe', 'TESISTA')
        self.owner = self.make_student(self.owner_user, '20201111')
        self.coauthor_user = self.make_user('coautor@unheval.edu.pe', 'TESISTA')
        self.coauthor = self.make_student(self.coauthor_user, '20202222')
        self.staff_user = self.make_user('sec@unheval.edu.pe', 'SECRETARIA')
        db.session.commit()
        self.token = self.token_for(self.owner_user, 'TESISTA')


class TestRequestDocumentFormats(RequestDocsBase):
    """Requisito 1: PDF o Word (doc/docx) con validación de contenido."""

    def test_extensions_accepted(self):
        for name in ('carta.pdf', 'fut.doc', 'fut.docx'):
            self.assertTrue(validate_document_file(name), name)
        for name in ('virus.exe', 'imagen.png', 'planilla.xlsx'):
            self.assertFalse(validate_document_file(name), name)

    def test_pdf_content_validated(self):
        ok = FakeFile('carta.pdf', pdf_bytes())
        corrupt = FakeFile('carta.pdf', io.BytesIO(b'Esto no es un PDF'))
        self.assertTrue(validate_upload_content('carta.pdf', ok))
        self.assertFalse(validate_upload_content('carta.pdf', corrupt))

    def test_docx_content_validated(self):
        ok = FakeFile('fut.docx', docx_bytes())
        fake = FakeFile('fut.docx', io.BytesIO(b'ZIP falso no es docx'))
        self.assertTrue(validate_upload_content('fut.docx', ok))
        self.assertFalse(validate_upload_content('fut.docx', fake))

    def test_doc_content_validated(self):
        ok = FakeFile('fut.doc', doc_bytes())
        fake = FakeFile('fut.doc', io.BytesIO(b'NO ES OLE'))
        self.assertTrue(validate_upload_content('fut.doc', ok))
        self.assertFalse(validate_upload_content('fut.doc', fake))

    def test_upload_pdf(self):
        thesis = self.make_thesis(self.owner)
        doc, error = DocumentService.upload(thesis.id, FakeFile('carta.pdf', pdf_bytes()),
                                            'Carta', 'CARTA_APROBACION')
        self.assertIsNone(error)
        self.assertEqual(doc.type, 'CARTA_APROBACION')

    def test_upload_docx(self):
        thesis = self.make_thesis(self.owner)
        doc, error = DocumentService.upload(thesis.id, FakeFile('fut.docx', docx_bytes()),
                                            'FUT', 'FUT')
        self.assertIsNone(error)
        self.assertEqual(doc.type, 'FUT')

    def test_upload_doc(self):
        thesis = self.make_thesis(self.owner)
        doc, error = DocumentService.upload(thesis.id, FakeFile('boleta.doc', doc_bytes()),
                                            'Boleta', 'BOLETA_PAGO')
        self.assertIsNone(error)
        self.assertEqual(doc.type, 'BOLETA_PAGO')

    def test_reject_corrupt_upload(self):
        thesis = self.make_thesis(self.owner)
        doc, error = DocumentService.upload(thesis.id, FakeFile('carta.pdf', io.BytesIO(b'MALA FIRMA')),
                                            'Carta', 'CARTA_APROBACION')
        self.assertIsNone(doc)
        self.assertIn('dañado', error)

    def test_request_requires_documented_checklist(self):
        from backend.services.document_service import REQUIRED_REQUEST_TYPES
        self.assertEqual(
            set(REQUIRED_REQUEST_TYPES),
            {'CARTA_APROBACION', 'BOLETA_PAGO', 'FUT', 'PDF_TESIS'},
        )

    def test_final_thesis_has_explicit_document_type(self):
        self.assertIn('TESIS_FINAL', DocumentService.infer_doc_type('tesis-final.pdf', 'TESIS_FINAL'))

    def test_docx_without_explicit_type_is_word_tesis(self):
        self.assertEqual(DocumentService.infer_doc_type('borrador.docx'), 'WORD_TESIS')


class TestSustentacionDocuments(RequestDocsBase):
    REQUIRED_TYPES = (
        'SOLICITUD_SUSTENTACION', 'RECIBO_SUSTENTACION',
        'APROBACION_JURADO_1', 'APROBACION_JURADO_2', 'APROBACION_JURADO_3',
    )

    def test_requires_exactly_five_documents(self):
        from backend.models.thesis_stage import STAGE_REQUIRED_DOCS

        requirements = STAGE_REQUIRED_DOCS['SUSTENTACION']
        self.assertEqual(tuple(item[0] for item in requirements), self.REQUIRED_TYPES)
        self.assertTrue(all(not optional for _, _, optional in requirements))
        for doc_type in self.REQUIRED_TYPES:
            self.assertEqual(DocumentService.infer_doc_type('archivo.pdf', doc_type), doc_type)

    def test_each_document_is_required_to_complete_checklist(self):
        from backend.models.document import Document
        from backend.models.thesis_stage import ThesisStage
        from backend.services.stage_flow_service import StageFlowService

        thesis = self.make_thesis(self.owner)
        stage = ThesisStage(thesis_id=thesis.id, code='SUSTENTACION',
                            name='Sustentación', order_index=3, status='en_proceso')
        db.session.add(stage)
        db.session.commit()
        for doc_type in self.REQUIRED_TYPES:
            db.session.add(Document(thesis_id=thesis.id, thesis_stage_id=stage.id,
                                    name=f'{doc_type}.pdf', type=doc_type, file_path='test.pdf'))
        db.session.commit()
        self.assertTrue(StageFlowService._checklist(thesis, stage)['complete'])
        for doc in stage.documents:
            original_type = doc.type
            doc.type = 'TESIS_FINAL'
            checklist = StageFlowService._checklist(thesis, stage)
            self.assertFalse(checklist['complete'], original_type)
            self.assertEqual(len(checklist['missing']), 1)
            doc.type = original_type


class TestThesisModality(RequestDocsBase):
    """Requisito 2: modalidad individual o grupal (dos tesistas)."""

    def create_request(self, coauthor_code=None):
        payload = {
            'title': 'Tesis de prueba',
            'student_code': self.owner.student_code,
            'letter_number': 'CARTA-2026-001',
            'expediente_code': 'CARTA-2026-001',
        }
        if coauthor_code:
            payload['coauthor_student_code'] = coauthor_code
        return self.client.post('/api/theses/', json=payload, headers=_auth(self.token))

    def test_individual_request_creates_single_member(self):
        resp = self.create_request()
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.get_json()['modality'], 'INDIVIDUAL')
        thesis = db.session.get(Thesis, resp.get_json()['id'])
        self.assertEqual(thesis.extra_members, [])

    def test_groupal_request_links_second_student(self):
        resp = self.create_request(coauthor_code=self.coauthor.student_code)
        self.assertEqual(resp.status_code, 201)
        body = resp.get_json()
        self.assertEqual(body['modality'], 'GRUPAL')
        self.assertEqual(len(body['members']), 2)
        thesis = db.session.get(Thesis, body['id'])
        self.assertEqual(len(thesis.extra_members), 1)
        self.assertEqual(thesis.extra_members[0].student_id, self.coauthor.id)
        self.assertEqual(thesis.extra_members[0].position, 2)

    def test_coauthor_equal_to_owner_is_rejected(self):
        resp = self.create_request(coauthor_code=self.owner.student_code)
        self.assertEqual(resp.status_code, 400)
        self.assertIn('usted mismo', resp.get_json()['error'])

    def test_unknown_coauthor_is_rejected(self):
        resp = self.create_request(coauthor_code='NOEXISTE')
        self.assertEqual(resp.status_code, 404)
        self.assertIn('no corresponde', resp.get_json()['error'])

    def test_no_duplicate_membership(self):
        """El mismo coprotagonista no puede figurar dos veces en el expediente."""
        resp = self.create_request(coauthor_code=self.coauthor.student_code)
        thesis_id = resp.get_json()['id']
        db.session.add(ThesisMember(thesis_id=thesis_id, student_id=self.coauthor.id, position=2))
        with self.assertRaises(Exception):
            db.session.commit()
        db.session.rollback()
        self.assertLessEqual(
            ThesisMember.query.filter_by(thesis_id=thesis_id, student_id=self.coauthor.id).count(),
            1,
            'La API no debe crear membresías duplicadas',
        )


class TestLetterNumber(RequestDocsBase):
    """Requisito 3: número de carta en lugar de número de recibo."""

    def test_letter_number_is_stored(self):
        resp = self.client.post('/api/theses/', json={
            'title': 'Tesis carta',
            'student_code': self.owner.student_code,
            'letter_number': 'CARTA-2026-777',
        }, headers=_auth(self.token))
        self.assertEqual(resp.status_code, 201)
        thesis = db.session.get(Thesis, resp.get_json()['id'])
        self.assertEqual(thesis.letter_number, 'CARTA-2026-777')

    def test_detail_exposes_letter_number_and_members(self):
        create = self.client.post('/api/theses/', json={
            'title': 'Tesis con coprotagonista',
            'student_code': self.owner.student_code,
            'letter_number': 'CARTA-2026-888',
            'coauthor_student_code': self.coauthor.student_code,
        }, headers=_auth(self.token))
        thesis_id = create.get_json()['id']

        staff_token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.get(f'/api/theses/{thesis_id}', headers=_auth(staff_token))
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertEqual(body['letter_number'], 'CARTA-2026-888')
        self.assertEqual(body['modality'], 'GRUPAL')
        self.assertEqual(len(body['members']), 2)
        self.assertEqual(body['members'][0]['position'], 1)
        self.assertEqual(body['members'][1]['position'], 2)

    def test_update_letter_number(self):
        create = self.client.post('/api/theses/', json={
            'title': 'Tesis editable',
            'student_code': self.owner.student_code,
            'letter_number': 'CARTA-2026-001',
        }, headers=_auth(self.token))
        thesis_id = create.get_json()['id']

        staff_token = self.token_for(self.staff_user, 'SECRETARIA')
        resp = self.client.put(f'/api/theses/{thesis_id}',
                               json={'letter_number': 'CARTA-2026-002'},
                               headers=_auth(staff_token))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()['letter_number'], 'CARTA-2026-002')


class TestStudentHistoryIncludesMembers(RequestDocsBase):
    """Requisito 4: el historial refleja modalidad, carta y tesistas."""

    def test_history_shows_modality_members_and_letter(self):
        self.client.post('/api/theses/', json={
            'title': 'Tesis en historial',
            'student_code': self.owner.student_code,
            'letter_number': 'CARTA-2026-999',
            'coauthor_student_code': self.coauthor.student_code,
        }, headers=_auth(self.token))

        resp = self.client.get('/api/theses/history', headers=_auth(self.token))
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data['total'], 1)
        entry = data['theses'][0]
        self.assertEqual(entry['modality'], 'GRUPAL')
        self.assertEqual(entry['letter_number'], 'CARTA-2026-999')
        self.assertEqual(len(entry['members']), 2)
        self.assertEqual(entry['members'][1]['student_code'], self.coauthor.student_code)


if __name__ == '__main__':
    unittest.main()
