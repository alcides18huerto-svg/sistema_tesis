"""Validación de la estructura académica de una tesis.

Detecta las secciones obligatorias (introducción, objetivos, marco teórico,
metodología, resultados, conclusiones, referencias) a partir del texto
extraído del documento. Heurística de dos niveles:

1. Encabezado: línea corta que comienza con el nombre de la sección.
2. Mención: la frase aparece en cualquier punto del documento.
"""
import re
import unicodedata

# (clave, etiqueta, variantes de título)
REQUIRED_SECTIONS = [
    ("introduccion",  "Introducción",   ["introduccion", "planteamiento del problema", "contextualizacion"]),
    ("objetivos",     "Objetivos",      ["objetivos", "objetivo general", "objetivos generales"]),
    ("marco_teorico", "Marco teórico",  ["marco teorico", "marco conceptual", "marco de referencia",
                                         "antecedentes", "revision de literatura", "revisión de literatura",
                                         "bases teoricas", "bases teóricas"]),
    ("metodologia",   "Metodología",    ["metodologia", "metodos", "metodos y materiales",
                                         "diseño metodologico", "diseño metodológico"]),
    ("resultados",    "Resultados",     ["resultados", "desarrollo", "implementacion", "implementación",
                                         "analisis y resultados", "análisis y resultados"]),
    ("conclusiones",  "Conclusiones",   ["conclusiones", "conclusion", "recomendaciones",
                                         "conclusiones y recomendaciones"]),
    ("referencias",   "Referencias",    ["referencias", "bibliografia", "fuentes bibliograficas",
                                         "referencias bibliograficas"]),
]


def _normalize(text: str) -> str:
    """Minúsculas, sin acentos ni caracteres no ASCII relevantes."""
    text = unicodedata.normalize('NFKD', text or '')
    text = ''.join(c for c in text if not unicodedata.combining(c))
    return text.lower()


def _is_heading_line(line: str) -> bool:
    """True si la línea parece un encabezado (corta y empieza con la sección)."""
    return 0 < len(line.strip()) <= 80


def check_structure(text: str) -> dict:
    """
    Evalúa la presencia de las secciones obligatorias.

    Retorna:
      {
        "sections": [{ key, label, present, via }],   # via: "encabezado" | "mencion"
        "missing": [labels...],
        "found": n,
        "total": m,
        "completeness_pct": float
      }
    """
    norm = _normalize(text)
    lines = [_normalize(line) for line in (text or '').splitlines()]

    sections = []
    for key, label, variants in REQUIRED_SECTIONS:
        present, via = False, None
        for variant in variants:
            if not variant:
                continue
            # 1) Encabezado: la línea empieza con la variante (opcionalmente
            #    precedida por numeración tipo "3." o "CAPÍTULO 3").
            for line in lines:
                stripped = re.sub(r'^[\s\.\d]*(capitulo\s*)?', '', line).strip()
                if stripped.startswith(variant) and _is_heading_line(stripped):
                    present, via = True, "encabezado"
                    break
            if present:
                break
            # 2) Mención en cualquier parte del texto.
            if re.search(r'\b' + re.escape(variant) + r'\b', norm):
                present, via = True, "mencion"
                break
        sections.append({
            "key": key,
            "label": label,
            "present": present,
            "via": via,
        })

    found = sum(1 for s in sections if s["present"])
    total = len(sections)
    return {
        "sections": sections,
        "missing": [s["label"] for s in sections if not s["present"]],
        "found": found,
        "total": total,
        "completeness_pct": round(found * 100.0 / total, 1) if total else 0.0,
    }
