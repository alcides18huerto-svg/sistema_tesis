"""Extracción de texto de documentos de tesis (PDF/DOCX/DOC) para revisión con IA.

El texto extraído se cachea por tesis en AI_CACHE_DIR para reutilizarlo en las
comparaciones de similitud (corpus) sin volver a leer el archivo.
"""
import os
import re
import json
import secrets
import zipfile
import html as _html
from datetime import datetime

MAX_TEXT_LENGTH = 200000
MIN_USEFUL_CHARS = 200
MAX_ZIP_MEMBERS = 1000
MAX_DOCX_XML_BYTES = 10 * 1024 * 1024

CACHE_DIR = os.environ.get(
    'AI_CACHE_DIR',
    os.path.join(os.path.dirname(__file__), '..', 'ai', 'data', 'cache')
)


def _read_docx(path: str) -> str:
    """Extrae el texto de un .docx (ZIP con word/document.xml) usando solo stdlib."""
    with zipfile.ZipFile(path, 'r') as zf:
        members = zf.infolist()
        if len(members) > MAX_ZIP_MEMBERS:
            raise ValueError("El DOCX contiene demasiados archivos internos.")
        info = zf.getinfo('word/document.xml')
        if info.file_size > MAX_DOCX_XML_BYTES:
            raise ValueError("El DOCX es demasiado grande para analizar.")
        with zf.open(info) as stream:
            raw = stream.read(MAX_DOCX_XML_BYTES + 1)
        if len(raw) > MAX_DOCX_XML_BYTES:
            raise ValueError("El DOCX es demasiado grande para analizar.")
        xml = raw.decode('utf-8', errors='ignore')

    paragraphs = re.findall(r'<w:p[ >].*?</w:p>', xml, flags=re.S)
    lines = []
    for para in paragraphs:
        parts = re.findall(r'<w:t[^>]*>(.*?)</w:t>', para, flags=re.S)
        line = _html.unescape(''.join(parts)).strip()
        if line:
            lines.append(line)
    if lines:
        return '\n'.join(lines)

    # Estructura inesperada: degradar quitando etiquetas.
    text = re.sub(r'<[^>]+>', ' ', xml)
    return _html.unescape(text)


def _read_pdf(path: str) -> str:
    """Extrae el texto de un PDF con pypdf (si está instalado)."""
    from pypdf import PdfReader  # import diferido: dependencia opcional ligera
    reader = PdfReader(path)
    pages = [(page.extract_text() or '') for page in reader.pages]
    return '\n'.join(pages)


def _read_basic(path: str) -> str:
    """Fallback sin dependencias: lee secuencias legibles de los bytes."""
    with open(path, 'rb') as f:
        raw = f.read()
    chunks, current = [], []
    for byte in raw:
        if 32 <= byte <= 126 or byte in (10, 13, 9):
            current.append(chr(byte))
        else:
            if len(current) > 10:
                chunks.append(''.join(current))
            current = []
    if current and len(current) > 10:
        chunks.append(''.join(current))
    return ' '.join(chunks)


def extract_text(file_path: str) -> dict:
    """
    Extrae el texto de un documento de tesis.

    Retorna: { text, characters, method, warning }  (warning puede ser None).
    """
    if not file_path or not os.path.exists(file_path):
        return {"text": "", "characters": 0, "method": "none",
                "warning": "Archivo no encontrado."}

    ext = (file_path.rsplit('.', 1)[-1] if '.' in file_path else '').lower()
    method, text, warning = ext, '', None

    try:
        if ext == 'docx':
            text = _read_docx(file_path)
        elif ext == 'pdf':
            try:
                text = _read_pdf(file_path)
            except ImportError:
                text = _read_basic(file_path)
                warning = "pypdf no está instalado; extracción básica de bytes."
            except Exception:
                text = _read_basic(file_path)
                warning = "No se pudo leer el PDF como texto (¿documento escaneado?); extracción básica."
        else:
            text = _read_basic(file_path)
            method = 'basic'
    except zipfile.BadZipFile:
        return {"text": "", "characters": 0, "method": method,
                "warning": "El documento está dañado o no es un archivo válido."}
    except Exception as exc:  # noqa: BLE001 — el endpoint decide cómo avisar
        return {"text": "", "characters": 0, "method": method,
                "warning": f"No se pudo extraer el texto: {exc}"}

    text = re.sub(r'[ \t]+', ' ', text).strip()
    if len(text) > MAX_TEXT_LENGTH:
        text = text[:MAX_TEXT_LENGTH]
        warning = warning or "Texto truncado al límite de análisis."

    if len(text) < MIN_USEFUL_CHARS:
        warning = warning or (
            "El documento no contiene texto extraíble (posible PDF escaneado)."
        )

    return {"text": text, "characters": len(text), "method": method,
            "warning": warning}


# ── Cache por tesis (corpus para similitud) ──────────────────────────────

def _cache_path(thesis_id: int) -> str:
    return os.path.join(CACHE_DIR, f"thesis_{int(thesis_id)}.json")


def save_to_cache(thesis_id: int, title: str, text: str) -> None:
    """Persiste el texto extraído de una tesis para el corpus de similitud."""
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        payload = {
            "thesis_id": int(thesis_id),
            "title": title or "",
            "text": (text or "")[:50000],
            "updated_at": datetime.utcnow().isoformat(timespec='seconds'),
        }
        with open(_cache_path(thesis_id), 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False)
    except OSError:
        pass  # el cache es best-effort: nunca rompe la revisión


def load_cached_texts(exclude_thesis_id: int = None) -> list:
    """Lista de { thesis_id, title, text } de tesis cacheadas (corpus)."""
    items = []
    try:
        names = os.listdir(CACHE_DIR)
    except OSError:
        return items
    for name in names:
        if not name.endswith('.json'):
            continue
        try:
            with open(os.path.join(CACHE_DIR, name), encoding='utf-8') as f:
                item = json.load(f)
        except (OSError, ValueError):
            continue
        if not isinstance(item, dict) or not item.get('text'):
            continue
        if exclude_thesis_id and item.get('thesis_id') == exclude_thesis_id:
            continue
        items.append(item)
    return items


def save_structure_document(title: str, text: str) -> bool:
    """
    Agrega un documento de estructura/plantilla subido por el administrador
    al corpus de similitud (thesis_id: None porque no pertenece a una tesis).
    """
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        key = 'structure_' + secrets.token_hex(8)
        payload = {
            "thesis_id": None,
            "title": title or "Documento de estructura",
            "text": (text or "")[:50000],
            "kind": "estructura",
            "updated_at": datetime.utcnow().isoformat(timespec='seconds'),
        }
        with open(os.path.join(CACHE_DIR, key + '.json'), 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False)
        return True
    except OSError:
        return False


def count_corpus() -> int:
    """Cantidad de documentos en el corpus de similitud."""
    return len(load_cached_texts())


def list_structure_documents() -> list:
    """Lista los documentos de estructura agregados por el administrador."""
    items = []
    try:
        names = os.listdir(CACHE_DIR)
    except OSError:
        return items
    for name in names:
        if not (name.startswith('structure_') and name.endswith('.json')):
            continue
        try:
            with open(os.path.join(CACHE_DIR, name), encoding='utf-8') as f:
                item = json.load(f)
            doc_id = name[:-5]  # quita .json
            text = item.get('text', '') or ''
            items.append({
                "id": doc_id,
                "title": item.get('title') or "Estructura de tesis",
                "updated_at": item.get('updated_at'),
                "characters": len(text),
                "preview": (text[:140] + '…') if len(text) > 140 else text,
            })
        except (OSError, ValueError):
            continue
    items.sort(key=lambda x: x.get('updated_at', '') or '', reverse=True)
    return items


def delete_structure_document(doc_id: str) -> bool:
    """Elimina un documento de estructura del corpus."""
    if not doc_id:
        return False
    safe_name = os.path.basename(doc_id).replace('.json', '')
    if not safe_name.startswith('structure_'):
        return False
    path = os.path.join(CACHE_DIR, f"{safe_name}.json")
    if os.path.exists(path):
        try:
            os.remove(path)
            return True
        except OSError:
            return False
    return False
