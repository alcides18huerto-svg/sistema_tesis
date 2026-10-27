"""
Visión por computadora y análisis de documentos (integridad, extracción y comparación).
"""

from backend.ai.computer_vision.document_analysis import (  # noqa: F401
    analyze_document_integrity,
    extract_text_basic,
    compare_documents,
)

__all__ = ["analyze_document_integrity", "extract_text_basic", "compare_documents"]
