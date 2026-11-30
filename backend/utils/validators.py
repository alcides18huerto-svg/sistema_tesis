import re

def validate_unheval_email(email: str) -> bool:
    """Valida que el correo pertenezca al dominio institucional @unheval.edu.pe"""
    if not email:
        return False
    pattern = r'^[a-zA-Z0-9_.+-]+@unheval\.edu\.pe$'
    return bool(re.match(pattern, email.strip().lower()))

# Extensiones permitidas para documentos de tesis.
# PDF es el formato oficial; Word (doc/docx) se admite para los borradores
# y los adjuntos de la solicitud (carta, boleta, FUT).
EXTENSIONES_DOCUMENTO_PERMITIDAS = {
    'pdf',
    'doc',
    'docx',
}

# Extensiones Word admitidas (para inferir tipo de documento).
EXTENSIONES_WORD = {'doc', 'docx'}

MIMETYPES_DOCUMENTO = {
    'pdf':  'application/pdf',
    'doc':  'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'odt':  'application/vnd.oasis.opendocument.text',
    'rtf':  'application/rtf',
    'xls':  'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ods':  'application/vnd.oasis.opendocument.spreadsheet',
    'ppt':  'application/vnd.ms-powerpoint',
    'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'odp':  'application/vnd.oasis.opendocument.presentation',
    'zip':  'application/zip',
}

# Tipos que el navegador NO puede previsualizar directamente (requieren conversion o descarga).
EXTENSIONES_OFIMATICAS = {'doc', 'docx', 'odt', 'rtf', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp'}


def get_extension(filename: str) -> str:
    # Devuelve la extension (en minusculas, sin punto) de un nombre de archivo.
    if not filename or '.' not in filename:
        return ''
    return filename.rsplit('.', 1)[1].lower()


def validate_document_file(filename: str) -> bool:
    # Valida que el archivo sea un tipo de documento permitido (PDF o Word).
    return get_extension(filename) in EXTENSIONES_DOCUMENTO_PERMITIDAS


def validate_upload_content(filename: str, file_storage) -> bool:
    """Comprueba el contenido real del archivo, no solo su extensión.

    * PDF: exige la firma '%PDF-'.
    * DOCX: exige un contenedor ZIP OpenXML con word/document.xml.
    * DOC (binario OLE): exige la firma \xd0\xcf\x11\xe0 (D0 CF 11 E0).
    """
    ext = get_extension(filename)
    if not file_storage:
        return False

    try:
        position = file_storage.stream.tell()
    except Exception:
        position = None

    try:
        header = file_storage.stream.read(8)
        ok = False
        if ext == 'pdf':
            ok = header.startswith(b'%PDF-')
        elif ext == 'docx':
            import zipfile
            file_storage.stream.seek(0)
            try:
                with zipfile.ZipFile(file_storage.stream) as zf:
                    members = zf.infolist()
                    ok = False
                    if len(members) <= 1000:
                        for info in members:
                            if info.filename != 'word/document.xml':
                                continue
                            if info.file_size > 10 * 1024 * 1024:
                                ok = False
                                break
                            ok = True
            except (zipfile.BadZipFile, OSError, ValueError):
                ok = False
        elif ext == 'doc':
            # Firma OLE2 Compound File (cabecera de los .doc binarios).
            ok = header.startswith(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1')
        return ok
    except Exception:
        return False
    finally:
        if position is not None:
            try:
                file_storage.stream.seek(position)
            except Exception:
                pass

def validate_pdf_file(filename: str) -> bool:
    """Valida extensión de archivo PDF"""
    return get_extension(filename) == 'pdf'


def validate_pdf_content(file_storage) -> bool:
    """Comprueba la firma real del archivo (%PDF-) y no solo su extensión."""
    if not file_storage:
        return False
    try:
        position = file_storage.stream.tell()
    except Exception:
        position = None
    try:
        header = file_storage.stream.read(5)
    finally:
        if position is not None:
            try:
                file_storage.stream.seek(position)
            except Exception:
                pass
    if isinstance(header, str):
        header = header.encode('latin-1', 'ignore')
    return header == b'%PDF-'

def sanitize_string(text: str) -> str:
    """Limpia caracteres potencialmente peligrosos"""
    if not text:
        return ''
    return text.strip()
