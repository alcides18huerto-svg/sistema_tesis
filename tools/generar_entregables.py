"""Genera entregables técnicos sin leer .env ni conectarse a la base de datos."""
import csv
import hashlib
import json
import re
import subprocess
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

TABLES = {
    "roles": "Catálogo de perfiles de autorización del sistema.",
    "users": "Identidad, credenciales protegidas y controles de acceso de cada usuario.",
    "students": "Perfil académico del tesista vinculado a un usuario.",
    "teachers": "Perfil docente; la categoría es referencial y no asigna cargos del jurado.",
    "theses": "Expediente central, FUT, revisión formal y datos académicos de la tesis.",
    "thesis_members": "Integrantes adicionales de una tesis grupal; el principal está en theses.student_id.",
    "thesis_stages": "Etapas Proyecto, Borrador y Sustentación con sus estados y fechas.",
    "stage_steps": "Pasos operativos y decisiones del flujo de cada etapa.",
    "documents": "Metadatos y rutas de los documentos físicos asociados a tesis y etapa.",
    "juries": "Designación de titulares y reservas con trazabilidad de sustituciones.",
    "evaluations": "Dictamen de un jurado para una etapa específica y rúbrica de sustentación.",
    "observations": "Observaciones detalladas vinculadas a una evaluación.",
    "stage_observations": "Observaciones generales del flujo de una etapa.",
    "stage_events": "Historial de acciones y responsables del expediente por etapa.",
    "thesis_meetings": "Bitácora de reuniones y acuerdos de asesoría.",
    "dictamenes": "Documento de dictamen consolidado vinculado al expediente.",
    "notifications": "Notificaciones internas y estado de lectura por usuario.",
    "holidays": "Calendario de feriados usado al calcular días hábiles.",
    "audit_logs": "Registro de acciones, entidades e IP para auditoría.",
    "ai_predictions": "Resultados históricos de predicciones o análisis IA de la tesis.",
    "ai_llm_config": "Configuración del proveedor LLM; la clave se conserva cifrada.",
    "revoked_tokens": "Identificadores de JWT revocados para impedir su reutilización.",
    "system_settings": "Parámetros globales almacenados como pares clave/valor.",
}

FIELDS = {
    "id": "Identificador primario del registro.",
    "name": "Nombre del registro o elemento.",
    "description": "Descripción del registro.",
    "user_id": "Usuario asociado al registro.",
    "email": "Correo electrónico de acceso; debe ser único.",
    "password_hash": "Hash de contraseña generado por Werkzeug; nunca contraseña en texto plano.",
    "first_name": "Nombres del usuario.",
    "last_name": "Apellidos del usuario.",
    "role_id": "Perfil de autorización asignado al usuario.",
    "is_active": "Indica si la cuenta está habilitada.",
    "created_at": "Fecha y hora de creación.",
    "updated_at": "Fecha y hora de última actualización; ORM actualiza al modificar.",
    "failed_attempts": "Intentos consecutivos fallidos de acceso.",
    "locked_until": "Fecha y hora hasta la cual se bloquea el acceso.",
    "suspended_at": "Fecha y hora de suspensión por política de seguridad.",
    "reset_code_hash": "Hash del código de recuperación; dato sensible.",
    "reset_code_expires": "Caducidad del código de recuperación.",
    "reset_code_attempts": "Intentos de validación del código de recuperación.",
    "reset_code_sent_at": "Último envío del código; controla la espera entre reenvíos.",
    "student_code": "Código académico único del tesista.",
    "faculty": "Facultad a la que pertenece el tesista.",
    "school": "Escuela o unidad académica.",
    "teacher_code": "Código institucional único del docente.",
    "department": "Departamento académico del docente.",
    "academic_degree": "Grado académico declarado.",
    "category": "Categoría o clasificación del registro; ver reglas por tabla.",
    "research_line": "Línea de investigación declarada.",
    "max_advising_capacity": "Capacidad máxima configurada de asesorías.",
    "thesis_id": "Expediente de tesis al que pertenece el registro.",
    "student_id": "Tesista relacionado con el registro.",
    "teacher_id": "Docente designado para el expediente.",
    "title": "Título de la tesis.",
    "advisor_teacher_id": "Asesor vinculado por identificador; fuente de autorización.",
    "advisor_name": "Nombre de asesor para presentación; no concede permisos por sí solo.",
    "expediente_code": "Código del expediente académico.",
    "letter_number": "Número de carta de aceptación del proyecto.",
    "fut_request": "Petición formulada en el Formulario Único de Trámite.",
    "fut_authority": "Autoridad a la que se dirige el FUT.",
    "fut_applicant_type": "Tipo de solicitante del FUT.",
    "fut_applicant_type_other": "Detalle de otro tipo de solicitante.",
    "fut_dni": "Documento de identidad declarado en el FUT; dato personal.",
    "fut_phone": "Teléfono declarado en el FUT; dato personal.",
    "fut_address": "Dirección declarada en el FUT; dato personal.",
    "fut_email": "Correo de contacto declarado en el FUT.",
    "fut_grounds": "Fundamentos de la solicitud del FUT.",
    "fut_place_date": "Lugar y fecha declarados en el FUT.",
    "fut_signature_name": "Nombre del firmante del FUT.",
    "fut_signature_data": "Contenido de la firma del FUT; dato sensible.",
    "fut_declaration": "Aceptación de la declaración del formulario.",
    "fut_signed_at": "Fecha y hora de firma del FUT.",
    "status": "Estado del registro; su dominio depende de la tabla y del servicio.",
    "submission_date": "Fecha y hora de presentación inicial del expediente.",
    "approval_date": "Fecha y hora de aprobación del expediente.",
    "file_path": "Ruta del archivo físico; no contiene sus bytes.",
    "stage": "Número de etapa académica del expediente.",
    "current_stage": "Código de la etapa actual: PROYECTO, BORRADOR o SUSTENTACION.",
    "stage_status": "Estado general de la etapa actual del expediente.",
    "formal_review_status": "Estado de la revisión formal por Secretaría.",
    "formal_review_note": "Nota u observación de la revisión formal.",
    "formal_review_by": "Identificador de quien registró la revisión formal.",
    "formal_review_at": "Fecha y hora de revisión formal.",
    "cut_code": "Código Único de Trámite del expediente.",
    "academic_line": "Subproceso académico configurado (M2.1 / M2.2).",
    "program_type": "Programa de posgrado del expediente.",
    "turnitin_percentage": "Porcentaje de similitud declarado o registrado.",
    "turnitin_status": "Estado de validación del control de similitud.",
    "turnitin_file_path": "Ruta del reporte físico de similitud.",
    "ethics_approved": "Indica conformidad de la revisión ética.",
    "ethics_checklist": "Contenido del checklist ético almacenado como texto.",
    "resolution_number": "Número de resolución académica.",
    "resolution_date": "Fecha y hora de resolución.",
    "defense_date": "Fecha y hora programada de sustentación.",
    "defense_modality": "Modalidad de sustentación.",
    "defense_location": "Lugar o referencia de acceso a la sustentación.",
    "defense_result": "Resultado final de sustentación.",
    "defense_score": "Calificación de sustentación.",
    "defense_act_number": "Número del acta de sustentación.",
    "defense_act_signed": "Indica si se registró acta firmada.",
    "repository_status": "Estado de publicación o depósito en repositorio.",
    "repository_url": "Dirección de publicación institucional.",
    "position": "Posición del integrante adicional en la tesis grupal.",
    "thesis_stage_id": "Etapa del documento o evento; NULL puede representar un registro sin etapa.",
    "code": "Código de etapa: PROYECTO, BORRADOR o SUSTENTACION.",
    "order_index": "Orden del paso o etapa en el flujo.",
    "submitted_at": "Fecha y hora de envío a trámite/revisión.",
    "completed_at": "Fecha y hora de conclusión.",
    "subsanacion_due_date": "Vencimiento de subsanación de observaciones.",
    "validated_by_user_id": "Usuario que validó la etapa.",
    "validated_at": "Fecha y hora de validación.",
    "stage_code": "Código de la etapa a la que pertenece el paso.",
    "step_code": "Código del paso en la definición de workflow.",
    "cycles": "Cantidad de ciclos de observaciones del paso.",
    "decision": "Decisión registrada para el paso.",
    "reference": "Número de resolución o acta indicado por el responsable.",
    "note": "Nota adicional del paso.",
    "completed_by_user_id": "Usuario que completó el paso.",
    "type": "Tipo documental utilizado para clasificar el archivo.",
    "file_hash": "Huella SHA-256 para integridad del documento.",
    "mime_type": "Tipo MIME del archivo.",
    "uploaded_at": "Fecha y hora de carga.",
    "role": "Cargo designado: PRESIDENTE, SECRETARIO, VOCAL o ACCESITARIO.",
    "assigned_date": "Fecha y hora de designación.",
    "acceptance_date": "Fecha y hora de aceptación del cargo.",
    "acceptance_document_id": "Documento de aceptación vinculado al cargo.",
    "reserve_slot": "Posición del accesitario: 1 o 2; NULL para titulares.",
    "replaces_jury_id": "Designación del titular reemplazado.",
    "substituted_role": "Cargo titular asumido por el accesitario activado.",
    "activated_at": "Fecha y hora de activación formal del accesitario.",
    "activation_reason": "Motivo obligatorio para la activación formal.",
    "jury_id": "Designación de jurado responsable del dictamen.",
    "eval_stage": "Etapa evaluada; evita mezclar dictámenes de Proyecto, Borrador y Sustentación.",
    "start_date": "Fecha y hora de inicio de evaluación.",
    "due_date": "Fecha y hora límite de evaluación; obligatoria.",
    "completed_date": "Fecha y hora de cierre del dictamen.",
    "rubric_dominio": "Puntuación de dominio en la rúbrica de sustentación.",
    "rubric_metodologia": "Puntuación de metodología en la rúbrica.",
    "rubric_defensa": "Puntuación de defensa en la rúbrica.",
    "rubric_total": "Total de la rúbrica calculado por el servicio.",
    "comments": "Comentarios generales del evaluador.",
    "evaluation_id": "Evaluación a la que pertenece la observación.",
    "page_number": "Página a la que se refiere la observación.",
    "line_number": "Línea a la que se refiere la observación.",
    "author_user_id": "Usuario autor de la observación.",
    "author_role": "Rol con el que se registró la observación.",
    "content": "Texto de la observación de etapa.",
    "actor_user_id": "Usuario que ejecutó la acción.",
    "actor_role": "Rol con el que se ejecutó la acción.",
    "event_type": "Código del evento del flujo.",
    "meeting_date": "Fecha y hora de la reunión.",
    "agreement": "Acuerdo o compromiso registrado en reunión.",
    "advisor_signed": "Indica conformidad/firma del asesor.",
    "student_signed": "Indica conformidad/firma del tesista.",
    "document_path": "Ruta del documento de dictamen.",
    "issued_date": "Fecha y hora de emisión.",
    "result": "Resultado consignado en el dictamen.",
    "message": "Texto de la notificación al usuario.",
    "is_read": "Indica si la notificación fue leída.",
    "date": "Fecha calendario del feriado.",
    "scope": "Ámbito del feriado: nacional, regional o institucional.",
    "action": "Descripción de la acción auditada.",
    "entity_type": "Tipo de entidad afectada.",
    "entity_id": "Identificador lógico de la entidad afectada; no es FK genérica.",
    "ip_address": "IP registrada para auditoría.",
    "timestamp": "Fecha y hora de la acción auditada.",
    "model_name": "Identificador del modelo IA.",
    "prediction_result": "Resultado del análisis serializado como texto.",
    "confidence_score": "Valor de confianza del resultado, si corresponde.",
    "base_url": "URL base del proveedor de IA compatible con OpenAI.",
    "api_key_enc": "Clave API cifrada con Fernet; secreto, no publicar.",
    "enabled": "Habilita o deshabilita el asistente IA.",
    "updated_by": "Identificador lógico del último responsable; sin FK declarada.",
    "jti": "Identificador único del JWT revocado; clave primaria.",
    "revoked_at": "Fecha y hora de revocación del JWT.",
    "expires_at": "Fecha y hora de expiración informativa del JWT.",
    "key": "Clave única del parámetro de configuración.",
    "value": "Valor textual del parámetro; interpretar según su clave.",
}


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, encoding="utf-8").strip()


def defaults(column):
    server = str(column.server_default.arg) if column.server_default is not None else "—"
    if column.table._autoincrement_column is column:
        server = f"Secuencia SERIAL ({column.table.name}_{column.name}_seq)"
    default = column.default
    if default is None:
        orm = "—"
    elif default.is_callable:
        orm = getattr(default.arg, "__name__", "función Python") + "()"
    else:
        orm = str(default.arg)
    return server, orm


def safe_source(name):
    path = Path(name)
    parts = set(path.parts)
    if parts & {".git", "venv", "node_modules", "__pycache__", ".pytest_cache", "entregables", "cache"}:
        return False
    if path.name.startswith(".env") and path.name != ".env.example":
        return False
    if path.suffix.lower() in {".log", ".dump", ".db", ".sqlite", ".sqlite3", ".pkl", ".h5", ".pyc"}:
        return False
    if name.startswith("backend/uploads/") and not name.startswith("backend/uploads/templates/"):
        return False
    return True


def write_word(source, target, landscape=False):
    """Representación Word de la documentación Markdown, con tablas y código."""
    from docx import Document
    from docx.enum.section import WD_ORIENT
    from docx.shared import Cm, Pt

    document = Document()
    section = document.sections[0]
    if landscape:
        section.orientation = WD_ORIENT.LANDSCAPE
        section.page_width, section.page_height = Cm(29.7), Cm(21)
    else:
        section.page_width, section.page_height = Cm(21), Cm(29.7)
    section.top_margin = section.bottom_margin = Cm(1.7)
    section.left_margin = section.right_margin = Cm(1.7)
    normal = document.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(9 if landscape else 10)
    normal.paragraph_format.space_after = Pt(5)
    section.header.paragraphs[0].text = "UNHEVAL · Sistema Integral de Gestión de Tesis"
    section.footer.paragraphs[0].text = "Entrega técnica · Uso académico interno · Sin credenciales ni datos reales"

    def inline(paragraph, value):
        value = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1 (\2)", value)
        for token in re.split(r"(\*\*.*?\*\*|`[^`]+`)", value):
            run = paragraph.add_run(token[2:-2] if token.startswith("**") else token.strip("`"))
            if token.startswith("**"):
                run.bold = True
            elif token.startswith("`"):
                run.font.name = "Consolas"
                run.font.size = Pt(8)

    lines = source.read_text(encoding="utf-8").splitlines()
    code = False
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("```"):
            code = not code
            i += 1
            continue
        if code:
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.space_after = Pt(0)
            run = paragraph.add_run(line)
            run.font.name = "Consolas"
            run.font.size = Pt(8)
        elif line.startswith("|"):
            group = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = re.split(r"(?<!\\)\|", lines[i].strip().strip("|"))
                if not all(re.fullmatch(r"\s*:?-+:?\s*", cell) for cell in cells):
                    group.append([c.strip().replace("\\|", "|") for c in cells])
                i += 1
            table = document.add_table(rows=0, cols=len(group[0]))
            table.style = "Light Shading Accent 1"
            for row_index, row in enumerate(group):
                cells = table.add_row().cells
                for cell, value in zip(cells, row):
                    inline(cell.paragraphs[0], value)
                    for run in cell.paragraphs[0].runs:
                        run.font.size = Pt(8 if landscape else 9)
                        if row_index == 0:
                            run.bold = True
            document.add_paragraph()
            continue
        elif line.startswith("#"):
            level = min(len(line) - len(line.lstrip("#")), 4)
            document.add_heading(line.lstrip("# "), level=level)
        elif line:
            bullet = line.startswith("- ")
            paragraph = document.add_paragraph(style="List Bullet" if bullet else "Normal")
            inline(paragraph, line[2:] if bullet else line)
        i += 1
    document.save(target)


def main():
    import backend.models  # noqa: F401; solo registra modelos, sin crear una app
    from backend.extensions import db
    from sqlalchemy import CheckConstraint, Index, MetaData, text
    from sqlalchemy.dialects import postgresql
    from sqlalchemy.schema import CreateIndex, CreateTable

    out = ROOT / "entregables"
    out.mkdir(exist_ok=True)
    revision = git("rev-parse", "HEAD")
    dialect = postgresql.dialect()
    metadata = MetaData()
    for table in db.metadata.sorted_tables:
        table.to_metadata(metadata)
    # Restricciones de reservas ya presentes en las migraciones, pero no
    # declaradas en el modelo ORM. No se toca db.metadata ni la base real.
    jury = metadata.tables["juries"]
    jury.append_constraint(CheckConstraint(
        "reserve_slot IS NULL OR reserve_slot IN (1, 2)", name="ck_juries_reserve_slot"
    ))
    Index(
        "uq_juries_thesis_reserve_slot", jury.c.thesis_id, jury.c.reserve_slot,
        unique=True, postgresql_where=text("UPPER(role) = 'ACCESITARIO' AND reserve_slot IS NOT NULL"),
    )
    tables = metadata.sorted_tables
    missing = {c.name for t in tables for c in t.columns} - FIELDS.keys()
    if missing or set(metadata.tables) - TABLES.keys():
        raise RuntimeError(f"Faltan descripciones del diccionario: {sorted(missing)}")
    sql = [
        "-- SISTEMA DE TESIS UNHEVAL — instalación nueva PostgreSQL",
        f"-- Revisión de referencia: {revision}",
        "-- Derivado de backend/models y restricciones de reservas de migraciones.",
        "-- No es un dump de datos ni un actualizador para bases existentes.",
        "-- Ejecutar en una base VACÍA con psql -v ON_ERROR_STOP=1 -f este_archivo.sql",
        "-- Los defaults Python/ORM no se convierten en defaults SQL.",
        "-- No se crean cuentas ni contraseñas predeterminadas.",
        "BEGIN;", "SET LOCAL client_encoding = 'UTF8';", "SET LOCAL search_path = public;",
    ]
    for table in tables:
        sql.append(f"\n-- {table.name}: {TABLES[table.name]}")
        sql.append(str(CreateTable(table).compile(dialect=dialect)).strip() + ";")
    for table in tables:
        for index in sorted(table.indexes, key=lambda i: i.name):
            sql.append(str(CreateIndex(index).compile(dialect=dialect)).strip() + ";")
    sql += [
        "\n-- Roles iniciales; sin usuarios ni información personal.",
        "INSERT INTO roles (id, name, description) VALUES",
        "(1, 'ADMINISTRADOR', 'Administrador general'),",
        "(2, 'SECRETARIA', 'Secretaría académica'),",
        "(3, 'JURADO', 'Docente jurado o asesor'),",
        "(4, 'TESISTA', 'Tesista o egresado');",
        "SELECT setval(pg_get_serial_sequence('roles', 'id'), (SELECT MAX(id) FROM roles), true);",
        "COMMIT;", "",
    ]
    (out / "04_BASE_DATOS_POSTGRESQL.sql").write_text(
        "\n".join(line.rstrip() for line in "\n".join(sql).splitlines()) + "\n", encoding="utf-8"
    )

    docs = [
        "# Diccionario de datos — Sistema de Tesis UNHEVAL", "",
        f"Revisión de referencia: `{revision}`.", "",
        "## Alcance y notación", "",
        "Estructura física del instalador `04_BASE_DATOS_POSTGRESQL.sql`, derivada de los modelos actuales. "
        "No se consultaron datos ni credenciales de la instalación local. "
        "Se documentan también los defaults Python, aunque no todos existen como DEFAULT en SQL.", "",
        "- PK: clave primaria. FK: clave foránea física. NULL: admite ausencia de valor.",
        "- UNIQUE de varias columnas: solo es única su combinación, no cada campo aislado.",
        "- `—`: no declarado; no significa que la aplicación carezca de validaciones.",
        "- `utcnow()`: fecha/hora UTC aplicada por Python al insertar; no es un DEFAULT SQL.",
        "- TIMESTAMP WITHOUT TIME ZONE: el campo no almacena zona; conservar la convención horaria del sistema.",
        "- Los estados no restringidos mediante CHECK se validan en los servicios; no atribuirlos a la BD.",
        "- Un valor de configuración no declarado como FK se identifica expresamente como lógico.", "",
        "## Inventario", "",
        "| Tabla | Campos | Finalidad |", "|---|---:|---|",
    ]
    docs += [f"| `{t.name}` | {len(t.columns)} | {TABLES[t.name]} |" for t in tables]
    rows = []
    for table in tables:
        docs += [
            "", f"## {table.name}", "", TABLES[table.name], "",
            "| Campo | Tipo PostgreSQL | NULL | Clave / referencia | DEFAULT SQL | Default ORM | Descripción |",
            "|---|---|---|---|---|---|---|",
        ]
        for c in table.columns:
            server, orm = defaults(c)
            keys = ["PK"] if c.primary_key else []
            keys += [
                f"FK → {fk.target_fullname}" + (f"; ON DELETE {fk.ondelete}" if fk.ondelete else "")
                for fk in c.foreign_keys
            ]
            if c.unique:
                keys.append("UNIQUE")
            row = {
                "tabla": table.name, "campo": c.name, "tipo_postgresql": str(c.type.compile(dialect=dialect)),
                "admite_null": "Sí" if c.nullable else "No",
                "clave_referencia": "; ".join(keys) or "—",
                "default_sql": server, "default_orm": orm, "descripcion": FIELDS[c.name],
            }
            rows.append(row)
            docs.append("| " + " | ".join(str(v).replace("|", "\\|") for k, v in row.items() if k != "tabla") + " |")
        docs += ["", "### Restricciones e índices", ""]
        for constraint in sorted(table.constraints, key=lambda x: (type(x).__name__, str(x.name))):
            kind = type(constraint).__name__
            if kind == "CheckConstraint":
                docs.append(f"- CHECK `{constraint.name or 'sin nombre'}`: `{constraint.sqltext}`.")
            elif kind == "UniqueConstraint":
                columns = ", ".join(c.name for c in constraint.columns)
                docs.append(f"- UNIQUE `{constraint.name or 'sin nombre'}`: `({columns})`.")
        for index in sorted(table.indexes, key=lambda i: i.name):
            docs.append(f"- Índice: `{str(CreateIndex(index).compile(dialect=dialect))}`.")
        docs.append("- Las claves primarias y foráneas se detallan en la tabla anterior.")
    docs += [
        "", "## Reglas funcionales que complementan la estructura", "",
        "- Etapas: PROYECTO, BORRADOR y SUSTENTACION. Cada dictamen pertenece a una etapa.",
        "- `evaluations`: la combinación `(jury_id, eval_stage)` es única.",
        "- `juries`: tres titulares y dos reservas distintas se validan en los servicios; "
        "el índice parcial impide repetir un slot de ACCESITARIO por tesis.",
        "- Reserva no equivale a evaluador activo: la activación exige sustitución, cargo, fecha y motivo.",
        "- Los cargos heredados AUXILIAR/AUDITOR no son evaluadores operativos. "
        "No confundirlos con categorías docentes informativas.",
        "- `documents.thesis_stage_id` permite separar archivos por etapa. NULL no autoriza a inferir una etapa.",
        "- Borrador muestra 18 meses como información visual; no existe una columna de vencimiento automático de 18 meses.",
        "- El plazo de revisión/subsanación de 15 días hábiles se calcula en servicios con el calendario de feriados.",
        "- Las rutas de archivos no contienen los documentos: se respalda también backend/uploads.",
        "- Tratar DNI, contacto, firmas, hashes, IP y credenciales cifradas según políticas de protección de datos.",
        "", f"**Total: {len(tables)} tablas y {len(rows)} campos.**", "",
    ]
    (out / "03_DICCIONARIO_DATOS.md").write_text("\n".join(docs), encoding="utf-8")
    with (out / "03_DICCIONARIO_DATOS.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]), delimiter=";")
        writer.writeheader()
        writer.writerows(rows)

    for stem, landscape in (
        ("01_MANUAL_INSTALACION_CONFIGURACION", False),
        ("02_GUIA_CODIGO_FUENTE", False),
        ("03_DICCIONARIO_DATOS", True),
    ):
        write_word(out / (stem + ".md"), out / (stem + ".docx"), landscape)

    names = set(git("ls-files").splitlines())
    names.update(git("ls-files", "--others", "--exclude-standard").splitlines())
    names.update({
        "tools/crear_administrador_inicial.py", "tools/generar_entregables.py",
        "tools/requirements-entregables.txt",
    })
    if (ROOT / "frontend/assets/css/app.css").is_file():
        names.add("frontend/assets/css/app.css")
    source_names = sorted(n for n in names if safe_source(n) and (ROOT / n).is_file())
    with zipfile.ZipFile(out / "02_CODIGO_FUENTE.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for name in source_names:
            archive.write(ROOT / name, name)
    filenames = [
        "README.md", "01_MANUAL_INSTALACION_CONFIGURACION.md", "02_GUIA_CODIGO_FUENTE.md",
        "02_CODIGO_FUENTE.zip", "03_DICCIONARIO_DATOS.md", "03_DICCIONARIO_DATOS.csv",
        "04_BASE_DATOS_POSTGRESQL.sql",
        "01_MANUAL_INSTALACION_CONFIGURACION.docx", "02_GUIA_CODIGO_FUENTE.docx",
        "03_DICCIONARIO_DATOS.docx",
    ]
    manifest = {
        "proyecto": "SISTEMA-TESIS-UNHEVAL", "generado_utc": datetime.now(timezone.utc).isoformat(),
        "revision_git_referencia": revision,
        "cambios_fuente_al_generar": sorted(
            name for name in (
                set(git("diff", "--name-only").splitlines())
                | set(git("diff", "--cached", "--name-only").splitlines())
                | set(git("ls-files", "--others", "--exclude-standard").splitlines())
            )
            if safe_source(name)
        ),
        "tablas": len(tables), "campos": len(rows), "archivos_codigo_fuente": len(source_names),
        "origen": "Modelos SQLAlchemy actuales; sin conexión a la base de datos.",
        "sha256": {name: hashlib.sha256((out / name).read_bytes()).hexdigest() for name in filenames},
    }
    (out / "MANIFIESTO.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Entrega generada en {out}: {len(tables)} tablas, {len(rows)} campos, {len(source_names)} archivos fuente.")


if __name__ == "__main__":
    main()
