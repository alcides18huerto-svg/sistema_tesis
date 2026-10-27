import os
import hashlib


def analyze_document_integrity(file_path):
    """
    Analiza la integridad de un documento PDF calculando su hash SHA-256
    y verificando metadatos básicos.
    """
    if not os.path.exists(file_path):
        return {"error": "Archivo no encontrado.", "path": file_path}

    sha256 = hashlib.sha256()
    file_size = os.path.getsize(file_path)

    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(4096), b""):
            sha256.update(chunk)

    is_pdf = False
    with open(file_path, "rb") as f:
        header = f.read(5)
        is_pdf = header == b'%PDF-'

    return {
        "file_path": file_path,
        "file_size_bytes": file_size,
        "file_size_mb": round(file_size / (1024 * 1024), 2),
        "sha256_hash": sha256.hexdigest(),
        "is_valid_pdf": is_pdf,
        "status": "VÁLIDO" if is_pdf else "FORMATO NO RECONOCIDO"
    }


def extract_text_basic(file_path):
    """
    Extracción básica de texto de PDF (sin librerías externas pesadas).
    Lee los bytes y extrae secuencias legibles.
    """
    if not os.path.exists(file_path):
        return {"error": "Archivo no encontrado."}

    try:
        with open(file_path, "rb") as f:
            raw = f.read()

        text_chunks = []
        current = []
        for byte in raw:
            if 32 <= byte <= 126 or byte in (10, 13, 9):
                current.append(chr(byte))
            else:
                if len(current) > 10:
                    text_chunks.append(''.join(current))
                current = []

        if current and len(current) > 10:
            text_chunks.append(''.join(current))

        extracted = ' '.join(text_chunks)
        word_count = len(extracted.split())

        return {
            "file_path": file_path,
            "characters_extracted": len(extracted),
            "word_count": word_count,
            "preview": extracted[:500] + "..." if len(extracted) > 500 else extracted,
            "status": "extraído_básico"
        }
    except Exception as e:
        return {"error": str(e)}


def compare_documents(path1, path2):
    """
    Compara dos documentos por su hash SHA-256 para detectar duplicados.
    """
    result1 = analyze_document_integrity(path1)
    result2 = analyze_document_integrity(path2)

    if "error" in result1 or "error" in result2:
        return {"error": "No se pudo analizar uno o ambos documentos."}

    is_duplicate = result1["sha256_hash"] == result2["sha256_hash"]

    return {
        "document_1": {"path": path1, "hash": result1["sha256_hash"], "size": result1["file_size_bytes"]},
        "document_2": {"path": path2, "hash": result2["sha256_hash"], "size": result2["file_size_bytes"]},
        "is_duplicate": is_duplicate,
        "similarity": "100% (idénticos)" if is_duplicate else "Diferentes"
    }
