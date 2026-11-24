"""Generador PDF mínimo, sin dependencias externas.

Produce un PDF 1.4 válido con texto Helvetica (WinAnsi) para los reportes
institucionales. No requiere reportlab, fpdf ni librerías del sistema.
"""
from datetime import datetime

_PAGE_W = 595
_PAGE_H = 842
_MARGIN = 42
_TOP = _PAGE_H - 56
_LINE_H = 13
_MAX_CHARS = 96


def _escape(text) -> str:
    """Escapa caracteres especiales de los literales de cadena de PDF."""
    out = []
    for ch in str(text or ''):
        code = ord(ch)
        if ch in ('\\', '(', ')'):
            out.append('\\' + ch)
        elif code < 32 or code > 255:
            out.append('?')  # Helvetica/WinAnsi no representa emojis ni CJK
        else:
            out.append(ch)
    return ''.join(out)


def build_pdf(title: str, lines, subtitle: str = '') -> bytes:
    """Devuelve un PDF con `title`, `subtitle` y una línea por elemento de `lines`."""
    generated = f"Generado: {datetime.utcnow().strftime('%d/%m/%Y %H:%M')} UTC"
    header = [str(title or 'Reporte'), str(subtitle or ''), generated, '']
    body = [str(x)[:_MAX_CHARS] for x in (lines or [])]
    all_lines = header + (body or ['Sin datos disponibles.'])

    per_page = int((_TOP - 60) / _LINE_H)
    pages = [all_lines[i:i + per_page] for i in range(0, len(all_lines), per_page)] or [['Sin datos.']]
    n_pages = len(pages)

    # Numeración de objetos: 1 catálogo, 2 páginas, 3 fuente,
    # luego pares (página, contenido) a partir del objeto 4.
    objects = {
        1: b'<< /Type /Catalog /Pages 2 0 R >>',
        2: ('<< /Type /Pages /Kids [%s] /Count %d >>' % (
            ' '.join(f'{4 + 2 * i} 0 R' for i in range(n_pages)), n_pages
        )).encode('latin-1'),
        3: b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    }

    for i, page_lines in enumerate(pages):
        page_num = 4 + 2 * i
        content_num = 5 + 2 * i
        objects[page_num] = (
            f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {_PAGE_W} {_PAGE_H}] '
            f'/Resources << /Font << /F1 3 0 R >> >> /Contents {content_num} 0 R >>'
        ).encode('latin-1')

        stream_lines = ['BT', '/F1 9 Tf', f'{_MARGIN} {_TOP} Td', f'{_LINE_H} TL']
        for ln in page_lines:
            stream_lines.append(f'({_escape(ln)}) Tj')
            stream_lines.append('T*')
        stream_lines.append('ET')
        stream = '\n'.join(stream_lines).encode('latin-1')
        objects[content_num] = (
            f'<< /Length {len(stream)} >>\nstream\n'.encode('latin-1')
            + stream + b'\nendstream'
        )

    out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    offsets = {}
    for num in sorted(objects):
        offsets[num] = len(out)
        out += f'{num} 0 obj\n'.encode('latin-1') + objects[num] + b'\nendobj\n'

    xref_pos = len(out)
    max_num = max(objects)
    out += f'xref\n0 {max_num + 1}\n'.encode('latin-1')
    out += b'0000000000 65535 f \n'
    for num in range(1, max_num + 1):
        if num in offsets:
            out += f'{offsets[num]:010d} 00000 n \n'.encode('latin-1')
        else:
            out += b'0000000000 65535 f \n'
    out += (
        f'trailer\n<< /Size {max_num + 1} /Root 1 0 R >>\n'
        f'startxref\n{xref_pos}\n%%EOF\n'
    ).encode('latin-1')
    return bytes(out)
