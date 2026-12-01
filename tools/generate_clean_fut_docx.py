"""Genera un FUT Word editable, limpio y sin marca de agua."""
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "frontend" / "assets" / "templates" / "FUT_UNHEVAL_EDITABLE.docx"
LOGO = ROOT / "frontend" / "assets" / "fonts" / "logo.png"
COLOR = "3F7472"


def run(text="", bold=False, size=18):
    props = f"<w:rPr>{'<w:b/>' if bold else ''}<w:sz w:val=\"{size}\"/></w:rPr>"
    return f"<w:r>{props}<w:t xml:space=\"preserve\">{escape(text)}</w:t></w:r>"


def paragraph(text="", bold=False, size=18, center=False):
    align = '<w:pPr><w:jc w:val="center"/></w:pPr>' if center else ""
    return f"<w:p>{align}{run(text, bold, size)}</w:p>"


def image():
    return """<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>
    <wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent cx="1050000" cy="1050000"/><wp:docPr id="1" name="Escudo UNHEVAL"/>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
        <pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1050000" cy="1050000"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>
      </a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r></w:p>"""


def cell(content, width=None, shaded=False):
    width_xml = f'<w:tcW w:w="{width}" w:type="dxa"/>' if width else ""
    shade = f'<w:shd w:fill="EAF3F2"/>' if shaded else ""
    return f"<w:tc><w:tcPr>{width_xml}{shade}<w:vAlign w:val=\"center\"/></w:tcPr>{content}</w:tc>"


def table(rows, widths=None, borders=True):
    border = (
        f"""<w:tblBorders><w:top w:val="single" w:sz="8" w:color="{COLOR}"/>
        <w:left w:val="single" w:sz="8" w:color="{COLOR}"/>
        <w:bottom w:val="single" w:sz="8" w:color="{COLOR}"/>
        <w:right w:val="single" w:sz="8" w:color="{COLOR}"/>
        <w:insideH w:val="single" w:sz="6" w:color="{COLOR}"/>
        <w:insideV w:val="single" w:sz="6" w:color="{COLOR}"/></w:tblBorders>"""
        if borders else
        """<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/>
        <w:bottom w:val="nil"/><w:right w:val="nil"/>
        <w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>"""
    )
    grid = "".join(f'<w:gridCol w:w="{w}"/>' for w in (widths or []))
    body = []
    for row in rows:
        cells = "".join(cell(value, widths[i] if widths else None) for i, value in enumerate(row))
        body.append(f"<w:tr>{cells}</w:tr>")
    return (
        f'<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>'
        f'<w:tblLayout w:type="fixed"/>{border}</w:tblPr><w:tblGrid>{grid}</w:tblGrid>'
        f'{"".join(body)}</w:tbl>'
    )


def field(label, lines=1):
    content = paragraph(label, True, 18)
    content += "".join(paragraph(" ") for _ in range(lines))
    return table([[content]], [10500])


header = table([[
    image(),
    paragraph('UNIVERSIDAD NACIONAL "HERMILIO VALDIZÁN"', True, 32, True)
    + paragraph("HUÁNUCO - PERÚ", True, 28, True),
]], [1800, 8700], False)

body = [
    header,
    paragraph("FORMULARIO ÚNICO DE TRÁMITE VIRTUAL", True, 30, True),
    field("1. SOLICITO:", 2),
    field("2. AUTORIDAD A QUIEN SE DIRIGE", 1),
    field("3. DATOS DEL USUARIO (NOMBRES Y APELLIDOS)", 1),
    field("4. DOCENTE, ADMINISTRATIVO, ALUMNO, EX ALUMNO, OTROS (ESPECIFICAR)", 1),
    table([[
        paragraph("5. DNI", True) + paragraph(" "),
        paragraph("6. TELÉFONO / CELULAR", True) + paragraph(" "),
    ]], [5250, 5250]),
    field("7. DOMICILIO DEL USUARIO (JR, AV, CALLE, PSJE, URB, DIST)", 1),
    field("8. CORREO ELECTRÓNICO (EMAIL)", 1),
    field("9. FUNDAMENTO DEL PEDIDO", 5),
    table([[
        paragraph("10. DOCUMENTOS QUE SE ADJUNTAN", True)
        + paragraph("• __________________________________")
        + paragraph("• __________________________________")
        + paragraph("• __________________________________"),
        paragraph("11. LUGAR Y FECHA", True) + paragraph(" ") + paragraph(" ")
        + paragraph("12. FIRMA DEL USUARIO", True) + paragraph(" ") + paragraph(" "),
    ]], [5250, 5250]),
]

document = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
 xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
 xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
 xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<w:body>%s<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="300" w:right="400" w:bottom="300" w:left="400"/></w:sectPr></w:body>
</w:document>""" % "".join(body)

content_types = """<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"""

root_rels = """<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

document_rels = """<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>
</Relationships>"""

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as archive:
    archive.writestr("[Content_Types].xml", content_types)
    archive.writestr("_rels/.rels", root_rels)
    archive.writestr("word/document.xml", document)
    archive.writestr("word/_rels/document.xml.rels", document_rels)
    archive.write(LOGO, "word/media/logo.png")

print(OUTPUT)
