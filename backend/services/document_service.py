import os
import re
import secrets
from datetime import datetime
from werkzeug.utils import secure_filename
from backend.models.document import Document
from backend.models.thesis import Thesis
from backend.extensions import db
from backend.utils.validators import (
    validate_document_file,
    validate_upload_content,
    get_extension,
    MIMETYPES_DOCUMENTO,
    EXTENSIONES_OFIMATICAS,
    EXTENSIONES_WORD,
)
from backend.utils.security import calculate_file_hash

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'documents')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Plantilla Word del informe de evaluación, compartida por todos los expedientes.
TEMPLATE_FOLDER = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'templates')
JURY_REPORT_TEMPLATE = 'informe_jurado.docx'
os.makedirs(TEMPLATE_FOLDER, exist_ok=True)

ALLOWED_TYPES = {
    'PDF_TESIS': 'Documento de tesis (PDF)',
    'WORD_TESIS': 'Documento de tesis (Word)',
    'CARTA_APROBACION': 'Carta de aceptación del proyecto',
    'CONFORMIDAD_ASESOR': 'Informe de conformidad del asesor',
    'PROYECTO': 'Proyecto de tesis en formato digital',
    'PROYECTO_CORREGIDO': 'Proyecto corregido (tras observaciones)',
    'RESOLUCION_APROBACION': 'Resolución de aprobación del proyecto',
    'ACTA_SUSTENTACION': 'Acta de sustentación',
    'BORRADOR': 'Borrador de tesis en formato digital',
    'BORRADOR_CORREGIDO': 'Borrador corregido (tras observaciones)',
    'INFORME_SIMILITUD': 'Informe de Similitud (PDF)',
    'INFORME_JURADO': 'Informe firmado del jurado (PDF)',
    'REPORTE_SIMILITUD': 'Reporte de Similitud (PDF)',
    'SOLICITUD_REVISION': 'Solicitud de revisión del borrador',
    'CONSTANCIA_SIMILITUD': 'Constancia de similitud',
    'SOLICITUD_SUSTENTACION': 'Solicitud de fecha y hora de sustentación',
    'SOLICITUD_PROYECTO': 'Solicitud dirigida al Decano / Director de Unidad de Investigación',
    'MATRIZ_LEVANTAMIENTO': 'Matriz o carta de levantamiento de observaciones',
    'TESIS_FINAL': 'Versión definitiva de la tesis aprobada (PDF con firmas y hojas preliminares)',
    'RECIBO_SUSTENTACION': 'Recibo de pago por derecho de sustentación',
    'APROBACION_JURADO_1': 'Aprobación del jurado 1',
    'APROBACION_JURADO_2': 'Aprobación del jurado 2',
    'APROBACION_JURADO_3': 'Aprobación del jurado 3',
    'CONSTANCIA_NO_ADEUDO': 'Constancia de no adeudo (biblioteca / laboratorios)',
    'CONSTANCIA_INSTRUMENTOS': 'Constancia de validación de instrumentos / recolección de datos',
    'CERTIFICADO_IDIOMA': 'Certificado de idiomas / ofimática',
    'DIAPOSITIVAS': 'Diapositivas de exposición (opcional)',
    'FICHA_INSCRIPCION': 'Ficha de Inscripción (PDF)',
    'CERTIFICADO': 'Certificado (PDF)',
    'BOLETA_PAGO': 'Comprobante de pago por derecho de inscripción de proyecto',
    'FUT': 'Formulario Único de Trámite (FUT)',
}

# Tipos que solo el jurado puede subir.
JURY_ONLY_TYPES = {'INFORME_JURADO'}

# Documentos obligatorios de la solicitud del tesista (carta, boleta, FUT y
# el PDF del proyecto de tesis que Secretaría usa para asignar la terna).
REQUIRED_REQUEST_TYPES = ('CARTA_APROBACION', 'BOLETA_PAGO', 'FUT', 'PDF_TESIS')

MAX_UPLOAD_NAME_LENGTH = 120


def sanitize_display_name(name: str, fallback: str) -> str:
    """Limpia el nombre visible del documento (anti-XSS y anti-path)."""
    clean = (name or '').strip()
    # Quita etiquetas HTML y caracteres de control
    clean = re.sub(r'<[^>]+>', '', clean)
    clean = re.sub(r'[\\/:*?"<>|\x00-\x1f]', '', clean)
    clean = clean.strip('. ')[:MAX_UPLOAD_NAME_LENGTH]
    return clean or (fallback or 'documento')


class DocumentService:
    @staticmethod
    def get_by_thesis(thesis_id: int):
        return Document.query.filter_by(thesis_id=thesis_id).order_by(Document.uploaded_at.desc()).all()

    @staticmethod
    def get_by_id(document_id: int):
        return Document.query.get(document_id)

    @staticmethod
    def infer_doc_type(filename: str, doc_type: str = None) -> str:
        """Tipo explícito si es válido; si no, deduce por extensión."""
        if doc_type and doc_type in ALLOWED_TYPES:
            return doc_type
        ext = get_extension(filename)
        if ext in EXTENSIONES_WORD:
            return 'WORD_TESIS'
        return 'PDF_TESIS'

    @staticmethod
    def upload(thesis_id: int, file, name: str, doc_type: str):
        if not file or not file.filename:
            return None, "No se proporcion\u00f3 archivo."

        if not validate_document_file(file.filename):
            return None, "Formato no permitido. Solo se aceptan archivos PDF, DOC o DOCX."

        if not validate_upload_content(file.filename, file):
            return None, (
                "El archivo está dañado o su extensión no coincide con su "
                "contenido real (PDF, DOC o DOCX válido requerido)."
            )

        thesis = Thesis.query.get(thesis_id)
        if not thesis:
            return None, "Tesis no encontrada."

        # Nombre en disco no enumerable (anti-enum/brute de uploads)
        ext = get_extension(file.filename) or 'bin'
        final_name = f"{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{secrets.token_hex(12)}.{ext}"
        file_path = os.path.join(UPLOAD_FOLDER, final_name)
        file.save(file_path)

        file_hash = calculate_file_hash(file_path)
        display_name = sanitize_display_name(name, secure_filename(file.filename) or final_name)

        doc = Document(
            thesis_id=thesis_id,
            name=display_name,
            type=DocumentService.infer_doc_type(file.filename, doc_type),
            file_path=final_name
        )
        doc.file_hash = file_hash
        db.session.add(doc)
        db.session.commit()
        return doc, None

    @staticmethod
    def get_mimetype(file_path: str) -> str:
        # Devuelve el mimetype segun la extension del archivo almacenado.
        return MIMETYPES_DOCUMENTO.get(get_extension(file_path), 'application/octet-stream')

    @staticmethod
    def is_office_file(file_path: str) -> bool:
        # Indica si el archivo es ofimatico (Word/Excel/PPT), que el navegador no renderiza.
        return get_extension(file_path) in EXTENSIONES_OFIMATICAS

    @staticmethod
    def is_zip_file(file_path: str) -> bool:
        # Indica si el archivo es una carpeta comprimida (.zip).
        return get_extension(file_path) == 'zip'

    @staticmethod
    def list_zip_contents(document_id: int):
        # Devuelve la lista de archivos dentro de una carpeta .zip sin extraerla en disco.
        import zipfile
        doc = Document.query.get(document_id)
        if not doc:
            return None, "Documento no encontrado."
        file_path = os.path.join(UPLOAD_FOLDER, doc.file_path)
        if get_extension(doc.file_path) != 'zip' or not os.path.exists(file_path):
            return None, "El documento no es una carpeta comprimida v\u00e1lida."
        try:
            with zipfile.ZipFile(file_path, 'r') as zf:
                entries = []
                for info in zf.infolist():
                    if info.is_dir():
                        continue
                    entries.append({
                        "name": info.filename,
                        "size": info.file_size,
                        "extension": get_extension(info.filename),
                    })
                return entries, None
        except zipfile.BadZipFile:
            return None, "El archivo ZIP est\u00e1 da\u00f1ado o no es v\u00e1lido."

    @staticmethod
    def delete(document_id: int):
        doc = Document.query.get(document_id)
        if not doc:
            return False, "Documento no encontrado."

        # Solo borra el basename dentro de UPLOAD_FOLDER (anti path traversal)
        safe_name = (doc.file_path or '').replace('\\', '/').split('/')[-1]
        file_path = os.path.join(UPLOAD_FOLDER, safe_name)
        if os.path.exists(file_path):
            os.remove(file_path)

        db.session.delete(doc)
        db.session.commit()
        return True, None

    @staticmethod
    def get_allowed_types():
        return ALLOWED_TYPES
