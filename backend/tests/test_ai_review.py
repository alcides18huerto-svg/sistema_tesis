"""Pruebas de la revisión de tesis con IA (Fase 1).

Cubre: validación de estructura, extracción de texto DOCX y el endpoint
POST /api/ai/review/<thesis_id> (auth, permisos y respuesta completa).
"""
import io
import os
import sys
import unittest
import zipfile
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401 (fuerza SQLite + AI_CACHE_DIR temporal)

from backend.app import create_app  # noqa: E402
from backend.extensions import db  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.models.role import Role  # noqa: E402
from backend.models.student import Student  # noqa: E402
from backend.models.teacher import Teacher  # noqa: E402
from backend.models.thesis import Thesis  # noqa: E402
from backend.models.jury import Jury  # noqa: E402
from backend.routes.ai_routes import _similarity_report  # noqa: E402
from backend.services.document_service import DocumentService, UPLOAD_FOLDER  # noqa: E402
from backend.services.text_extraction import extract_text, load_cached_texts  # noqa: E402
from backend.ai.nlp.structure import check_structure  # noqa: E402
from flask_jwt_extended import create_access_token  # noqa: E402

FULL_THESIS_TEXT = "\n".join([
    "UNIVERSIDAD NACIONAL DE HUANUCO - FACULTAD DE INGENIERIA",
    "1. Introduccion",
    "El presente trabajo de investigacion aborda la gestion de expedientes "
    "de tesis en la universidad, con el proposito de mejorar los tiempos "
    "de revision del jurado evaluador y la trazabilidad documental.",
    "2. Objetivos",
    "Objetivo General: Disenar un sistema de gestion de tesis que permita "
    "automatizar el seguimiento de expedientes y alertas de plazo.",
    "3. Marco Teorico",
    "La literatura tecnica describe modelos de madurez de procesos "
    "academicos, metricas de productividad docente y tecnicas de "
    "clasificacion supervisada aplicadas a documentos academicos.",
    "4. Metodologia",
    "Se utilizo un enfoque cuantitativo con diseno no experimental: "
    "coleccion de datos historicos de evaluaciones y aplicacion de "
    "algoritmos de aprendizaje automatico sobre el dataset obtenido.",
    "5. Resultados",
    "Los resultados muestran una mejora en el tiempo de respuesta del "
    "proceso de revision y una reduccion de observaciones recurrentes "
    "gracias a la deteccion temprana de secciones faltantes.",
    "6. Conclusiones",
    "Se concluye que la automatizacion del flujo de revision mejora la "
    "calidad del expediente y reduce el plazo de evaluacion del jurado.",
    "7. Referencias",
    "Bibliografia: [1] Perez (2020) Gestion academica. [2] Lopez (2021) "
    "Aprendizaje automatico aplicado a la educacion superior.",
])


def build_docx_bytes(paragraphs):
    """Construye un .docx mínimo válido con un párrafo por línea dada."""
    body = ''.join(
        f'<w:p><w:r><w:t>{_xml_escape(p)}</w:t></w:r></w:p>'
        for p in paragraphs
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('[Content_Types].xml',
                   '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                   '<Default Extension="xml" ContentType="application/xml"/></Types>')
        z.writestr('word/document.xml',
                   '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                   f'<w:body>{body}</w:body></w:document>')
    buf.seek(0)
    return buf


def _xml_escape(text):
    return (text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))


class FakeFile:
    """Archivo simulado cuyo save() escribe en el filesystem."""
    def __init__(self, filename, data):
        self.filename = filename
        self.name = filename
        self._data = data
        self.stream = data

    def save(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f:
            f.write(self._data.getvalue())


class StructureTest(unittest.TestCase):
    def test_complete_structure(self):
        result = check_structure(FULL_THESIS_TEXT)
        self.assertEqual(result['missing'], [])
        self.assertEqual(result['found'], result['total'])
        self.assertEqual(result['completeness_pct'], 100.0)

    def test_missing_sections(self):
        result = check_structure("1. Introduccion\n\nTexto breve del documento.")
        self.assertIn('Metodología', result['missing'])
        self.assertIn('Referencias', result['missing'])
        self.assertLess(result['found'], result['total'])
        self.assertGreater(result['completeness_pct'], 0)

    def test_heading_detection(self):
        result = check_structure(FULL_THESIS_TEXT)
        by_key = {s['key']: s for s in result['sections']}
        self.assertTrue(by_key['metodologia']['present'])
        self.assertEqual(by_key['metodologia']['via'], 'encabezado')

    def test_mentions_do_not_count_as_sections(self):
        text = (
            "Esta introducción describe los objetivos y el marco teórico. "
            "La metodología presenta resultados preliminares, conclusiones "
            "y referencias."
        )
        result = check_structure(text)

        self.assertEqual(result['found'], 0)
        self.assertEqual(result['completeness_pct'], 0.0)
        self.assertEqual(len(result['missing']), result['total'])
        self.assertTrue(all(
            not section['present'] and section['via'] == 'mencion'
            for section in result['sections']
        ))

    def test_heading_variant_wins_over_earlier_mention(self):
        result = check_structure(
            "La metodología incluye un marco teórico y antecedentes previos.\n"
            "Bases teóricas\nContenido de la sección."
        )
        section = next(
            section for section in result['sections']
            if section['key'] == 'marco_teorico'
        )

        self.assertTrue(section['present'])
        self.assertEqual(section['via'], 'encabezado')

    def test_empty_text(self):
        result = check_structure("")
        self.assertEqual(result['found'], 0)
        self.assertEqual(result['completeness_pct'], 0.0)


class ExtractionTest(unittest.TestCase):
    def test_docx_paragraphs_preserved(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, 'tesis.docx')
            with open(path, 'wb') as f:
                f.write(build_docx_bytes(
                    ['4. Metodologia', 'Parrafo uno de la tesis.',
                     'Parrafo dos de la tesis.']).getvalue())
            result = extract_text(path)

        self.assertEqual(result['method'], 'docx')
        self.assertIn('Metodologia', result['text'])
        self.assertEqual(result['text'].count('\n'), 2)
        self.assertGreater(result['characters'], 0)

    def test_missing_file(self):
        result = extract_text(os.path.join(UPLOAD_FOLDER, 'no_existe.pdf'))
        self.assertEqual(result['text'], '')
        self.assertIsNotNone(result['warning'])


class ReviewEndpointTest(unittest.TestCase):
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

    def _seed(self):
        roles = [Role(name=n, description='x')
                 for n in ('ADMINISTRADOR', 'TESISTA', 'JURADO')]
        db.session.add_all(roles)
        db.session.flush()
        by_name = {r.name: r for r in roles}

        self.admin = User(email='admin@unheval.edu.pe', first_name='Admin',
                          last_name='Sistema', role_id=by_name['ADMINISTRADOR'].id,
                          is_active=True)
        self.admin.set_password('Passw0rd123')

        self.owner_user = User(email='owner@unheval.edu.pe', first_name='Dueno',
                               last_name='Tesista', role_id=by_name['TESISTA'].id,
                               is_active=True)
        self.owner_user.set_password('Passw0rd123')

        self.other_user = User(email='otro@unheval.edu.pe', first_name='Otro',
                               last_name='Estudiante', role_id=by_name['TESISTA'].id,
                               is_active=True)
        self.other_user.set_password('Passw0rd123')

        self.teacher_user = User(email='docente@unheval.edu.pe', first_name='Jury',
                                 last_name='Evaluador', role_id=by_name['JURADO'].id,
                                 is_active=True)
        self.teacher_user.set_password('Passw0rd123')
        db.session.add_all([self.admin, self.owner_user, self.other_user,
                            self.teacher_user])
        db.session.flush()

        self.owner = Student(user_id=self.owner_user.id, student_code='20200001',
                             faculty='Ingenieria', school='Sistemas')
        self.other = Student(user_id=self.other_user.id, student_code='20200002',
                             faculty='Ingenieria', school='Sistemas')
        db.session.add_all([self.owner, self.other])
        db.session.flush()

        self.teacher = Teacher(user_id=self.teacher_user.id, teacher_code='T001',
                               department='Sistemas', academic_degree='Ing.')
        db.session.add(self.teacher)
        db.session.flush()

        self.thesis = Thesis(title='Gestion de tesis con IA', student_id=self.owner.id,
                             status='EN_REVISION')
        db.session.add(self.thesis)
        db.session.flush()

        # Documento Word completo (supera MIN_USEFUL_CHARS)
        doc, err = DocumentService.upload(
            self.thesis.id,
            FakeFile('tesis.docx', build_docx_bytes(FULL_THESIS_TEXT.split('\n'))),
            'Tesis Word', None)
        self.assertIsNone(err)
        self.doc = doc
        self._created_files.append(doc.file_path)

        # Jurado asignado (docente) sobre la misma tesis
        db.session.add(Jury(thesis_id=self.thesis.id, teacher_id=self.teacher.id,
                            role='PRESIDENTE'))
        db.session.commit()

    def _headers(self, user, role_name):
        token = create_access_token(identity=str(user.id),
                                    additional_claims={'role': role_name})
        return {'Authorization': f'Bearer {token}'}

    # ── Endpoint ──────────────────────────────────────────────────────
    def test_similarity_without_comparables_reports_no_data(self):
        with patch('backend.routes.ai_routes.load_cached_texts', return_value=[]):
            report = _similarity_report(self.thesis, 'texto de prueba')

        self.assertFalse(report['available'])
        self.assertIsNone(report['max_percent'])
        self.assertEqual(report['label'], 'Sin datos')

    def test_requires_token(self):
        res = self.client.post(f'/api/ai/review/{self.thesis.id}')
        self.assertEqual(res.status_code, 401)

    def test_missing_thesis_returns_404(self):
        res = self.client.post('/api/ai/review/99999',
                               headers=self._headers(self.admin, 'ADMINISTRADOR'))
        self.assertEqual(res.status_code, 404)

    def test_forbidden_for_unrelated_student(self):
        res = self.client.post(f'/api/ai/review/{self.thesis.id}',
                               headers=self._headers(self.other_user, 'TESISTA'))
        self.assertEqual(res.status_code, 403)

    def test_full_review_as_admin(self):
        res = self.client.post(f'/api/ai/review/{self.thesis.id}',
                               headers=self._headers(self.admin, 'ADMINISTRADOR'))
        self.assertEqual(res.status_code, 200)
        data = res.get_json()

        for key in ('structure', 'keywords', 'similarity', 'prediction',
                    'warnings', 'extraction', 'document'):
            self.assertIn(key, data)

        self.assertTrue(data['extraction']['has_text'])
        self.assertEqual(data['structure']['completeness_pct'], 100.0)
        self.assertEqual(data['structure']['missing'], [])
        self.assertTrue(data['keywords'])
        self.assertIn('probability_approval', data['prediction'])
        self.assertIn('model_source', data['prediction'])
        self.assertGreater(data['prediction']['training_samples'], 0)
        self.assertIn('label', data['similarity'])
        self.assertEqual(data['warnings'], [])

    def test_review_can_compare_one_favorable_and_one_observed_reference(self):
        favorable = Thesis(title='Referencia aprobada', student_id=self.owner.id,
                          status='APROBADO')
        observed = Thesis(title='Referencia observada', student_id=self.owner.id,
                          status='OBSERVADO')
        db.session.add_all([favorable, observed])
        db.session.commit()

        res = self.client.post(
            f'/api/ai/review/{self.thesis.id}',
            json={'reference_ids': [favorable.id, observed.id]},
            headers=self._headers(self.admin, 'ADMINISTRADOR'),
        )

        self.assertEqual(res.status_code, 200)
        examples = res.get_json()['reference_examples']
        self.assertEqual(
            {example['category'] for example in examples},
            {'favorable', 'requiere_revision'},
        )
        self.assertTrue(all(example['source'] == 'titulo' for example in examples))

    def test_review_cannot_use_an_inaccessible_reference(self):
        reference = Thesis(title='Referencia privada', student_id=self.other.id,
                           status='APROBADO')
        db.session.add(reference)
        db.session.commit()

        res = self.client.post(
            f'/api/ai/review/{self.thesis.id}',
            json={'reference_ids': [reference.id]},
            headers=self._headers(self.owner_user, 'TESISTA'),
        )

        self.assertEqual(res.status_code, 403)

    def test_review_as_assigned_juror(self):
        res = self.client.post(f'/api/ai/review/{self.thesis.id}',
                               headers=self._headers(self.teacher_user, 'JURADO'))
        self.assertEqual(res.status_code, 200)

    def test_review_without_analyzable_document(self):
        thesis2 = Thesis(title='Sin documento', student_id=self.owner.id,
                         status='REGISTRADO')
        db.session.add(thesis2)
        db.session.commit()

        res = self.client.post(f'/api/ai/review/{thesis2.id}',
                               headers=self._headers(self.admin, 'ADMINISTRADOR'))
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIsNone(data['structure'])
        self.assertFalse(data['extraction']['has_text'])
        self.assertTrue(data['warnings'])
        self.assertIsNone(data['document'])

    def test_text_is_cached_for_similarity_corpus(self):
        self.client.post(f'/api/ai/review/{self.thesis.id}',
                         headers=self._headers(self.admin, 'ADMINISTRADOR'))
        corpus = load_cached_texts()
        self.assertTrue(any(c['thesis_id'] == self.thesis.id for c in corpus))


if __name__ == '__main__':
    unittest.main()
