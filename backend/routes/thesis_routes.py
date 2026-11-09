from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity, get_jwt
from datetime import datetime
from backend.models.thesis import Thesis
from backend.models.thesis_member import ThesisMember
from backend.models.student import Student
from backend.models.user import User
from backend.models.teacher import Teacher
from backend.models.jury import Jury
from backend.services.thesis_service import ThesisService
from backend.services.business_days_service import BusinessDaysService
from backend.services.thesis_state_machine import ThesisStateError, ThesisStateMachine
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import (
    CATEGORY_EXTRA_ROLE,
    PRINCIPAL_JURY_ROLES,
    ROLE_ESTUDIANTE,
    ROLE_SECRETARIA,
    TEACHER_CATEGORY_AUDITOR,
    TEACHER_CATEGORY_AUXILIAR,
    TEACHER_CATEGORY_PRINCIPAL,
    THESIS_MIN_JURIES,
)
from backend.services.teacher_service import TeacherService, category_label
from backend.utils.validators import sanitize_string, get_extension
from backend.utils.access_control import (
    can_access_thesis,
    can_access_thesis_id,
    get_student_by_user,
    user_is_staff,
)
from backend.extensions import db

thesis_bp = Blueprint('thesis_bp', __name__)

# Estados de tesis en los que el expediente ya no tiene plazo de revisión.
CLOSED_THESIS_STATUSES = ("APROBADO", "RECHAZADO")

# Un expediente en este estado ya tiene el documento enviado por el estudiante
# (Secretaría ya no necesita volver a subirlo: solo designa la terna).
AUTHORIZED_THESIS_STATUS = "REGISTRADO"

# Tipos de documento que representan la tesis enviada por el estudiante.
THESIS_DOCUMENT_TYPES = ("PDF_TESIS", "WORD_TESIS")


def _is_truthy(value):
    """Interpreta banderas booleanas enviadas como JSON (true, "1", "true", ...)."""
    if isinstance(value, bool):
        return value
    return str(value or "").strip().lower() in ("1", "true", "yes", "si", "sí")


# Roles que pueden registrar actos institucionales del expediente
# (etapa, similitud, ética, programación y acta de sustentación, repositorio).
INSTITUTIONAL_ROLES = (ROLE_SECRETARIA, 'ADMINISTRADOR')

# Nota mínima aprobatoria de la sustentación (escala vigesimal).
DEFENSE_MIN_PASSING_SCORE = 14.0
DEFENSE_MAX_SCORE = 20.0


def _deny_unless_can_access(thesis):
    """Devuelve una respuesta 403 si el usuario actual no puede ver el expediente.

    Cierra el acceso a expedientes ajenos (IDOR) en las rutas que antes solo
    exigían estar autenticado. Devuelve ``None`` si el acceso está permitido.
    """
    if not can_access_thesis(get_request_user(), get_request_role(), thesis):
        return jsonify({
            "error": "Acceso Denegado",
            "message": "No tiene permisos sobre este expediente."
        }), 403
    return None


def _is_thesis_closed(thesis):
    """True si la tesis ya fue revisada/dictaminada y por tanto no tiene plazo."""
    return (thesis.status or "").upper() in CLOSED_THESIS_STATUSES


def _thesis_traffic_light(thesis):
    """Semáforo del plazo de revisión; None si la tesis ya está dictaminada."""
    if _is_thesis_closed(thesis):
        return None
    for jury in thesis.juries:
        evaluation = jury.evaluations[0] if jury.evaluations else None
        if evaluation and evaluation.due_date:
            return BusinessDaysService.get_traffic_light_status(evaluation.due_date.date())
    return None

@thesis_bp.route('/', methods=['GET'])
@token_required
def list_theses():
    role = get_request_role()
    user = get_request_user()
    query = Thesis.query

    teacher = None
    if role == ROLE_ESTUDIANTE:
        query = query.join(Student).filter(Student.user_id == user.id)
    elif role == 'DOCENTE':
        teacher = get_teacher_for(user.id)
        if not teacher:
            return jsonify([]), 200

        # Solo expedientes donde el docente es jurado formal o asesor
        # designado; ambos por ID, nunca por nombre.
        from sqlalchemy import or_
        query = query.outerjoin(Jury, Jury.thesis_id == Thesis.id).filter(
            or_(
                Jury.teacher_id == teacher.id,
                Thesis.advisor_teacher_id == teacher.id,
            )
        ).distinct()

    theses = query.order_by(Thesis.submission_date.desc()).all()
    result = []
    for t in theses:
        author_name = "N/A"
        if t.author and t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

        my_role = None
        my_eval_status = None
        if role == 'DOCENTE' and teacher:
            for j in t.juries:
                if j.teacher_id == teacher.id:
                    my_role = j.role
                    if j.evaluations:
                        my_eval_status = j.evaluations[0].status
                    break
            if not my_role and t.advisor_teacher_id == teacher.id:
                my_role = "DOCENTE ASESOR"

        traffic_light = _thesis_traffic_light(t)

        cut = getattr(t, 'cut_code', None) or (f"CUT-{t.submission_date.year if t.submission_date else 2026}-{str(t.id).zfill(4)}" if t.id else None)
        resolution_num = getattr(t, 'resolution_number', None) or (f"RD-{str(t.id).zfill(3)}-{t.submission_date.year if t.submission_date else 2026}-D-FPSI-UNHEVAL" if t.status in ('EN_REVISION', 'APROBADO', 'SUSTENTADO') else None)

        result.append({
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "stage": getattr(t, 'stage', 1) or 1,
            "cut_code": cut,
            "program_type": getattr(t, 'program_type', 'Maestría en Psicología') or 'Maestría en Psicología',
            "research_line": getattr(t, 'research_line', 'Psicología Clínica y de la Salud') or 'Psicología Clínica y de la Salud',
            "turnitin_percentage": getattr(t, 'turnitin_percentage', None),
            "turnitin_status": getattr(t, 'turnitin_status', 'PENDIENTE') or 'PENDIENTE',
            "ethics_approved": bool(getattr(t, 'ethics_approved', False)),
            "resolution_number": resolution_num,
            "author": author_name,
            "advisor_name": t.advisor_name,
            "expediente_code": t.expediente_code or cut or f"EXP-{t.submission_date.year if t.submission_date else ''}-{str(t.id).zfill(3)}",
            "letter_number": t.letter_number,
            "members": _thesis_members_payload(t),
            "modality": "GRUPAL" if (t.extra_members or []) else "INDIVIDUAL",
            "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
            "defense_date": t.defense_date.strftime("%Y-%m-%d %H:%M") if getattr(t, 'defense_date', None) else None,
            "defense_result": getattr(t, 'defense_result', None),
            "repository_status": getattr(t, 'repository_status', 'PENDIENTE') or 'PENDIENTE',
            "traffic_light": traffic_light,
            "my_role": my_role,
            "my_evaluation_status": my_eval_status
        })
    return jsonify(result), 200

def get_teacher_for(user_id):
    return Teacher.query.filter_by(user_id=user_id).first()

@thesis_bp.route('/<int:thesis_id>', methods=['GET'])
@token_required
def get_thesis(thesis_id):
    t = Thesis.query.get(thesis_id)
    if not t:
        return jsonify({"error": "Tesis no encontrada"}), 404
    if not can_access_thesis(get_request_user(), get_request_role(), t):
        return jsonify({"error": "No tiene permiso para ver esta tesis"}), 403

    juries_data = []
    for j in t.juries:
        teacher_name = "N/A"
        teacher = getattr(j, 'teacher', None) or Teacher.query.get(j.teacher_id)
        if teacher and teacher.user:
            teacher_name = f"{teacher.user.first_name} {teacher.user.last_name}"
        eval_status = j.evaluations[0].status if j.evaluations else "PENDIENTE"
        juries_data.append({
            "jury_id": j.id,
            "role": j.role,
            "teacher_name": teacher_name,
            "status": j.status,
            "evaluation_status": eval_status
        })

    author_name = "N/A"
    student_code = "N/A"
    if t.author:
        student_code = t.author.student_code
        if t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

    from backend.services.document_service import DocumentService
    documents_data = []
    for d in t.documents:  # noqa: E741
        documents_data.append({
            "id": d.id,
            "file_name": d.name,
            "file_path": (d.file_path or '').replace('\\', '/').split('/')[-1],
            "type": d.type,
            "extension": get_extension(d.file_path),
            "mime_type": DocumentService.get_mimetype(d.file_path),
            "is_office": DocumentService.is_office_file(d.file_path),
            "is_folder": DocumentService.is_zip_file(d.file_path),
            "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else None
        })

    traffic_light = _thesis_traffic_light(t)
    cut = getattr(t, 'cut_code', None) or (f"CUT-{t.submission_date.year if t.submission_date else 2026}-{str(t.id).zfill(4)}" if t.id else None)
    resolution_num = getattr(t, 'resolution_number', None) or (f"RD-{str(t.id).zfill(3)}-{t.submission_date.year if t.submission_date else 2026}-D-FPSI-UNHEVAL" if t.status in ('EN_REVISION', 'APROBADO', 'SUSTENTADO') else None)
    meetings_data = [m.to_dict() for m in getattr(t, 'meetings', [])]

    return jsonify({
        "id": t.id,
        "title": t.title,
        "status": t.status,
        "stage": getattr(t, 'stage', 1) or 1,
        "cut_code": cut,
        "program_type": getattr(t, 'program_type', 'Maestría en Psicología') or 'Maestría en Psicología',
        "research_line": getattr(t, 'research_line', 'Psicología Clínica y de la Salud') or 'Psicología Clínica y de la Salud',
        "turnitin_percentage": getattr(t, 'turnitin_percentage', None),
        "turnitin_status": getattr(t, 'turnitin_status', 'PENDIENTE') or 'PENDIENTE',
        "turnitin_file_path": getattr(t, 'turnitin_file_path', None),
        "ethics_approved": bool(getattr(t, 'ethics_approved', False)),
        "ethics_checklist": getattr(t, 'ethics_checklist', None),
        "resolution_number": resolution_num,
        "resolution_date": t.resolution_date.strftime("%Y-%m-%d") if getattr(t, 'resolution_date', None) else None,
        "defense_date": t.defense_date.strftime("%Y-%m-%d %H:%M") if getattr(t, 'defense_date', None) else None,
        "defense_modality": getattr(t, 'defense_modality', 'PRESENCIAL') or 'PRESENCIAL',
        "defense_location": getattr(t, 'defense_location', 'Auditorio de Posgrado - Facultad de Psicología') or 'Auditorio de Posgrado - Facultad de Psicología',
        "defense_result": getattr(t, 'defense_result', None),
        "defense_score": getattr(t, 'defense_score', None),
        "defense_act_number": getattr(t, 'defense_act_number', None),
        "defense_act_signed": bool(getattr(t, 'defense_act_signed', False)),
        "repository_status": getattr(t, 'repository_status', 'PENDIENTE') or 'PENDIENTE',
        "repository_url": getattr(t, 'repository_url', None),
        "author": author_name,
        "student_code": student_code,
        "advisor_name": t.advisor_name,
        "advisor_teacher_id": t.advisor_teacher_id,
        "expediente_code": t.expediente_code or cut or f"EXP-{t.submission_date.year if t.submission_date else ''}-{str(t.id).zfill(3)}",
        "letter_number": t.letter_number,
        "members": _thesis_members_payload(t),
        "modality": "GRUPAL" if (t.extra_members or []) else "INDIVIDUAL",
        "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
        "traffic_light": traffic_light,
        "juries": juries_data,
        "documents": documents_data,
        "meetings": meetings_data,
        "has_official_pdf": any(doc.type == 'PDF_TESIS' for doc in t.documents),
        "has_similarity_report": any(doc.type == 'INFORME_SIMILITUD' for doc in t.documents)
    }), 200

@thesis_bp.route('/<int:thesis_id>/assign-jury', methods=['POST'])
@role_required(ROLE_SECRETARIA)
def assign_jury(thesis_id):
    data = request.get_json() or {}
    juries_list = data.get('juries')

    if not juries_list:
        # Compatibilidad con formato anterior de 3 jurados
        p = data.get('president_id')
        s = data.get('secretary_id')
        v = data.get('vocal_id')
        juries_list = []
        if p:
            juries_list.append({"teacher_id": int(p), "role": "PRESIDENTE"})
        if s:
            juries_list.append({"teacher_id": int(s), "role": "SECRETARIO"})
        if v:
            juries_list.append({"teacher_id": int(v), "role": "VOCAL"})

    if not juries_list or len(juries_list) == 0:
        return jsonify({"error": "Debe asignar al menos un docente o miembro del jurado"}), 400

    # ── Reglas de negocio de la terna ────────────────────────────────────────
    # 3 roles obligatorios: PRESIDENTE, SECRETARIO y VOCAL (docentes PRINCIPAL).
    # 2 roles complementarios: ASESOR (auxiliar) y AUDITOR, elegidos al azar.
    REQUIRED_ROLES = set(PRINCIPAL_JURY_ROLES)
    MAX_JURIES = THESIS_MIN_JURIES
    REQUIRED_EXTRA_ROLES = set(CATEGORY_EXTRA_ROLE.values())

    assigned_roles = [(item.get('role') or 'JURADO').upper() for item in juries_list]
    missing = REQUIRED_ROLES - set(assigned_roles)
    if missing:
        return jsonify({
            "error": (
                "Faltan roles obligatorios en la terna: "
                + ", ".join(sorted(missing))
                + ". La terna exige Presidente, Secretario y Vocal."
            )
        }), 400

    # Regla UNHEVAL: la terna siempre incluye 1 auxiliar y 1 auditor.
    missing_extras = REQUIRED_EXTRA_ROLES - set(assigned_roles)
    if missing_extras:
        return jsonify({
            "error": (
                "La terna debe incluir un docente AUXILIAR (rol ASESOR) y un docente "
                "AUDITOR (rol AUDITOR), elegidos al azar. Falta: "
                + ", ".join(sorted(missing_extras))
            )
        }), 400

    if len(juries_list) > MAX_JURIES:
        return jsonify({
            "error": f"La terna admite como máximo {MAX_JURIES} jurados (3 principales + 1 auxiliar + 1 auditor)"
        }), 400

    if len(juries_list) < THESIS_MIN_JURIES:
        return jsonify({
            "error": f"La terna debe tener {THESIS_MIN_JURIES} jurados como mínimo"
        }), 400

    teacher_ids = [int(item['teacher_id']) for item in juries_list if item.get('teacher_id')]
    if not teacher_ids:
        return jsonify({"error": "Debe seleccionar los docentes para la asignación"}), 400

    # ── Coherencia categoria <-> rol de terna ────────────────────────────────
    teachers_by_id = {
        t.id: t for t in Teacher.query.filter(Teacher.id.in_(teacher_ids)).all()
    }
    for item in juries_list:
        try:
            teacher = teachers_by_id.get(int(item.get('teacher_id')))
        except (TypeError, ValueError):
            teacher = None
        if not teacher:
            continue
        role_name = (item.get('role') or 'JURADO').upper()
        category = TeacherService.category_of(teacher)
        if role_name == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUXILIAR] and category != TEACHER_CATEGORY_AUXILIAR:
            return jsonify({
                "error": f"El rol ASESOR corresponde a un docente AUXILIAR; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400
        if role_name == CATEGORY_EXTRA_ROLE[TEACHER_CATEGORY_AUDITOR] and category != TEACHER_CATEGORY_AUDITOR:
            return jsonify({
                "error": f"El rol AUDITOR corresponde a un docente AUDITOR; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400
        if role_name in PRINCIPAL_JURY_ROLES and category != TEACHER_CATEGORY_PRINCIPAL:
            return jsonify({
                "error": f"El rol {role_name} debe recaer en un docente PRINCIPAL; "
                         f"el docente {teacher.teacher_code} es {category_label(category)}."
            }), 400

    # Ningún docente puede ocupar dos roles en la misma terna
    if len(set(teacher_ids)) != len(teacher_ids):
        return jsonify({"error": "Ningún docente puede ocupar dos roles en la misma terna"}), 400

    existing_teachers = Teacher.query.filter(Teacher.id.in_(teacher_ids)).all()
    existing_ids = {t.id for t in existing_teachers}
    for tid in teacher_ids:
        if tid not in existing_ids:
            return jsonify({"error": f"El docente con ID {tid} no existe"}), 404

    requester_role = get_request_role()
    solo_jurados = _is_truthy(data.get('solo_jurados'))

    thesis = Thesis.query.get(thesis_id)
    if not thesis:
        return jsonify({"error": "Expediente no encontrado"}), 404

    # Modo "solo_jurados": el documento ya lo envió el estudiante en su solicitud,
    # por lo que Secretaría únicamente designa la terna (no vuelve a subir el PDF).
    if solo_jurados or thesis.status == AUTHORIZED_THESIS_STATUS:
        if requester_role == ROLE_ESTUDIANTE:
            return jsonify({"error": "Solo Secretaría puede asignar la terna de jurados"}), 403
        if not any(d.type in THESIS_DOCUMENT_TYPES for d in thesis.documents):
            return jsonify({
                "error": "El expediente no tiene el documento de tesis enviado por el estudiante."
            }), 400

    if thesis.juries and len(thesis.juries) > 0:
        return jsonify({"error": "La tesis ya tiene jurados asignados"}), 409

    try:
        assigned = ThesisService.assign_juries(thesis_id=thesis_id, juries_list=juries_list)
        # Avanzar a Etapa 2 y generar número de Resolución Decanal oficial
        if getattr(thesis, 'stage', 1) < 2:
            thesis.stage = 2
        if not getattr(thesis, 'resolution_number', None):
            thesis.resolution_number = f"RD-{str(thesis.id).zfill(3)}-{datetime.utcnow().year}-D-FPSI-UNHEVAL"
            thesis.resolution_date = datetime.utcnow()
        db.session.commit()
    except ThesisStateError as exc:
        db.session.rollback()
        return jsonify({"error": exc.message}), 409
    AuditService.log(f"Asignación de {len(assigned)} jurados a tesis ID {thesis_id}", entity_type="THESIS", entity_id=thesis_id)

    return jsonify({
        "message": f"Se asignaron {len(assigned)} jurados exitosamente con plazo de 15 días hábiles",
        "count": len(assigned)
    }), 200

THESIS_DOCUMENT_TYPES = ("PDF_TESIS", "WORD_TESIS")

# Documentos obligatorios que el tesista adjunta a la solicitud.
REQUEST_REQUIRED_DOC_TYPES = ("CARTA_APROBACION", "BOLETA_PAGO", "FUT")

# Extensiones aceptadas en los adjuntos de la solicitud.
REQUEST_DOC_EXTENSIONS = (".pdf", ".doc", ".docx")


def _resolve_coauthor(data, requesting_student):
    """Resuelve el segundo tesista (modalidad grupal).

    Devuelve (student, error_response). Nunca devuelve al tesista principal:
    el sistema no debe registrar a la misma persona dos veces.
    """
    raw_code = (data.get('coauthor_student_code') or '').strip()
    if not raw_code:
        return None, None  # modalidad individual

    coauthor = Student.query.filter(
        Student.student_code.ilike(raw_code)
    ).first()
    if not coauthor:
        return None, (jsonify({
            "error": f"El código del segundo tesista ({raw_code}) no corresponde a ningún estudiante registrado."
        }), 404)
    if requesting_student and coauthor.id == requesting_student.id:
        return None, (jsonify({
            "error": "El segundo tesista no puede ser usted mismo."
        }), 400)
    return coauthor, None


@thesis_bp.route('/', methods=['POST'])
@role_required(ROLE_ESTUDIANTE, ROLE_SECRETARIA)
def create_thesis():
    data = request.get_json() or {}
    title = data.get('title')
    student_code = data.get('student_code')
    advisor_name = sanitize_string(data.get('advisor_name', ''))
    expediente_code = sanitize_string(data.get('expediente_code', ''))
    letter_number = sanitize_string(data.get('letter_number', ''))
    advisor_teacher, advisor_error = _resolve_advisor(data)
    if advisor_error:
        return advisor_error

    if not title or not student_code:
        return jsonify({"error": "Faltan datos obligatorios (título, código de estudiante)"}), 400

    if request_user_is_secretaria_or_admin():
        student = Student.query.filter_by(student_code=student_code).first()
        if not student:
            return jsonify({"error": "Estudiante no encontrado en la base de datos"}), 404
    else:
        student = Student.query.filter_by(user_id=get_jwt_identity()).first()
        if not student:
            return jsonify({"error": "Estudiante no encontrado en la base de datos"}), 404
        if student_code and student_code != student.student_code:
            other = Student.query.filter_by(student_code=student_code).first()
            if other and other.id != student.id:
                return jsonify({"error": "No puede registrar una tesis para otro estudiante"}), 403

    # Modalidad: individual (1 tesista) o grupal (2 tesistas).
    coauthor, coauthor_error = _resolve_coauthor(data, student)
    if coauthor_error:
        return coauthor_error

    program_type = sanitize_string(data.get('program_type', 'Maestría en Psicología')) or 'Maestría en Psicología'
    research_line = sanitize_string(data.get('research_line', 'Psicología Clínica y de la Salud')) or 'Psicología Clínica y de la Salud'
    stage = int(data.get('stage', 1)) if data.get('stage') else 1
    cut_code = sanitize_string(data.get('cut_code', ''))

    new_thesis = Thesis(
        title=title,
        student_id=student.id,
        status="REGISTRADO",
        stage=stage,
        program_type=program_type,
        research_line=research_line,
        cut_code=cut_code or None,
        advisor_teacher_id=advisor_teacher.id if advisor_teacher else None,
        advisor_name=advisor_name or (_teacher_display_name(advisor_teacher) if advisor_teacher else None),
        expediente_code=expediente_code or cut_code or None,
        letter_number=letter_number or None,
    )
    db.session.add(new_thesis)
    db.session.flush()

    if not new_thesis.cut_code:
        new_thesis.cut_code = f"CUT-{datetime.utcnow().year}-{str(new_thesis.id).zfill(4)}"
    if not new_thesis.expediente_code:
        new_thesis.expediente_code = new_thesis.cut_code

    if coauthor:
        db.session.add(ThesisMember(
            thesis_id=new_thesis.id,
            student_id=coauthor.id,
            position=2,
        ))
    db.session.commit()

    AuditService.log(
        f"Tesis registrada: {title[:30]}..."
        + (" (modalidad grupal con 2 tesistas)" if coauthor else " (modalidad individual)"),
        entity_type="THESIS", entity_id=new_thesis.id,
    )
    return jsonify({
        "message": "Tesis registrada exitosamente",
        "id": new_thesis.id,
        "modality": "GRUPAL" if coauthor else "INDIVIDUAL",
        "members": [
            {"student_id": student.id, "student_code": student.student_code, "position": 1},
            *([
                {"student_id": coauthor.id, "student_code": coauthor.student_code, "position": 2}
            ] if coauthor else []),
        ],
    }), 201


@thesis_bp.route('/<int:thesis_id>', methods=['PUT'])
@role_required(ROLE_SECRETARIA, 'ADMINISTRADOR')
def update_thesis(thesis_id):
    # Completa los datos del expediente (docente asesor y número de expediente).""
    thesis = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}

    # El asesor se cambia por ID; `advisor_name` queda como etiqueta derivada.
    if 'advisor_teacher_id' in data or 'advisor_name' in data:
        advisor_teacher, advisor_error = _resolve_advisor(data)
        if advisor_error:
            return advisor_error
        thesis.advisor_teacher_id = advisor_teacher.id if advisor_teacher else None
        thesis.advisor_name = (
            _teacher_display_name(advisor_teacher) if advisor_teacher
            else (sanitize_string(data.get('advisor_name')) or None)
        )
    if 'expediente_code' in data:
        thesis.expediente_code = sanitize_string(data.get('expediente_code')) or None
    if 'letter_number' in data:
        thesis.letter_number = sanitize_string(data.get('letter_number')) or None
    if data.get('title'):
        thesis.title = sanitize_string(data.get('title'))

    db.session.commit()
    AuditService.log(f"Expediente ID {thesis_id} actualizado", entity_type="THESIS", entity_id=thesis_id)

    return jsonify({
        "message": "Expediente actualizado exitosamente",
        "id": thesis.id,
        "advisor_name": thesis.advisor_name,
        "advisor_teacher_id": thesis.advisor_teacher_id,
        "expediente_code": thesis.expediente_code,
        "letter_number": thesis.letter_number
    }), 200


def _thesis_members_payload(thesis):
    """Tesistas del expediente: principal (posición 1) + coprotagonista (2)."""
    members = []
    if thesis.author and thesis.author.user:
        u = thesis.author.user
        members.append({
            "position": 1,
            "student_id": thesis.author.id,
            "student_code": thesis.author.student_code,
            "name": f"{u.first_name} {u.last_name}".strip(),
            "email": u.email,
            "faculty": thesis.author.faculty,
            "school": thesis.author.school,
        })
    for m in (thesis.extra_members or []):
        s = m.student
        if s and s.user:
            members.append({
                "position": 2,
                "student_id": s.id,
                "student_code": s.student_code,
                "name": f"{s.user.first_name} {s.user.last_name}".strip(),
                "email": s.user.email,
                "faculty": s.faculty,
                "school": s.school,
            })
    return members


def _teacher_display_name(teacher):
    """Nombre para mostrar del docente ("Nombres Apellidos")."""
    if not teacher:
        return None
    user = teacher.user
    if not user:
        return teacher.teacher_code
    return f"{user.first_name} {user.last_name}".strip() or teacher.teacher_code


def _resolve_advisor(data):
    """Valida y resuelve el asesor de un expediente a partir del payload.

    Devuelve (teacher, error_response). Solo se acepta `advisor_teacher_id`;
    enviar únicamente `advisor_name` conserva compatibilidad pero NO otorga
    acceso (no crea vínculo de autorización).
    """
    raw_id = data.get('advisor_teacher_id')
    if raw_id in (None, '', 0, '0'):
        return None, None
    try:
        teacher_id = int(raw_id)
    except (TypeError, ValueError):
        return None, (jsonify({"error": "advisor_teacher_id debe ser un entero"}), 400)
    teacher = Teacher.query.get(teacher_id)
    if not teacher:
        return None, (jsonify({"error": "El docente asesor indicado no existe"}), 404)
    return teacher, None

def request_user_is_secretaria_or_admin():
    return user_is_staff(get_request_role())


@thesis_bp.route('/history', methods=['GET'])
@token_required
def get_my_history():
    """Historial del estudiante autenticado: todas sus solicitudes, revisiones y observaciones."""
    from backend.services.student_history_service import StudentHistoryService

    role = get_request_role()
    if role != ROLE_ESTUDIANTE:
        return jsonify({"error": "Este historial es exclusivo del rol ESTUDIANTE"}), 403

    history = StudentHistoryService.get_history_for_student(get_request_user().id)
    if history is None:
        return jsonify({"error": "El usuario autenticado no tiene perfil de estudiante"}), 404
    return jsonify(history), 200


@thesis_bp.route('/student/<int:student_id>/history', methods=['GET'])
@token_required
def get_student_history(student_id):
    """Historial de un estudiante concreto (estudiante dueño o Secretaría/Admin)."""
    from backend.services.student_history_service import StudentHistoryService

    user = get_request_user()
    role = get_request_role()
    if not StudentHistoryService.can_view(user, role, student_id):
        return jsonify({"error": "No tiene permiso para ver el historial de este estudiante"}), 403

    student = Student.query.get(student_id)
    if not student:
        return jsonify({"error": "Estudiante no encontrado"}), 404

    history = StudentHistoryService.get_history_for_student(student.user_id)
    if history is None:
        return jsonify({"error": "El estudiante no tiene perfil válido"}), 404
    return jsonify(history), 200


# =========================================================================
# ENDPOINTS ADAPTADOS: GESTIÓN DE TESIS - POSGRADO PSICOLOGÍA
# Manual de Procedimientos y Arquitectura de Sistema (6 Etapas / 6 Pestañas)
# =========================================================================

@thesis_bp.route('/teachers-matrix', methods=['GET'])
@token_required
def get_teachers_matrix():
    """Matriz de coincidencia por líneas de investigación y carga tutorial (Pestaña 2)."""
    teachers = Teacher.query.all()
    matrix = []
    for t in teachers:
        user = t.user
        full_name = f"{user.first_name} {user.last_name}".strip() if user else t.teacher_code
        email = user.email if user else ""
        # Contar tesis que asesora activamente
        active_theses_count = Thesis.query.filter_by(advisor_teacher_id=t.id).filter(
            Thesis.status.in_(['REGISTRADO', 'EN_REVISION', 'OBSERVADO', 'APROBADO'])
        ).count()
        # Contar participaciones como jurado
        juries_count = Jury.query.filter_by(teacher_id=t.id).count()

        max_cap = getattr(t, 'max_advising_capacity', 5) or 5
        line = getattr(t, 'research_line', 'Psicología Clínica y de la Salud') or 'Psicología Clínica y de la Salud'

        matrix.append({
            "teacher_id": t.id,
            "teacher_code": t.teacher_code,
            "name": full_name,
            "email": email,
            "category": t.category or "AUXILIAR",
            "academic_degree": t.academic_degree or "Magíster",
            "research_line": line,
            "active_advising_count": active_theses_count,
            "max_advising_capacity": max_cap,
            "juries_count": juries_count,
            "is_overloaded": active_theses_count >= max_cap,
            "availability_status": "SOBRECARGADO" if active_theses_count >= max_cap else "DISPONIBLE"
        })
    return jsonify(matrix), 200


@thesis_bp.route('/<int:thesis_id>/stage', methods=['PUT'])
@role_required(*INSTITUTIONAL_ROLES)
def update_thesis_stage(thesis_id):
    """Actualiza la etapa del flujo del procedimiento (1 a 6)."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    try:
        new_stage = int(data.get('stage'))
    except (TypeError, ValueError):
        new_stage = None
    if new_stage is None or new_stage < 1 or new_stage > 6:
        return jsonify({"error": "La etapa debe ser un número entero entre 1 y 6"}), 400

    t.stage = new_stage
    if t.stage == 4 and t.status in ('EN_REVISION', 'REGISTRADO'):
        t.status = 'APROBADO'
    elif t.stage == 5 and t.status != 'SUSTENTADO':
        t.status = 'APROBADO'
    elif t.stage == 6:
        t.status = 'SUSTENTADO'
        t.repository_status = 'DEPOSITADO'

    db.session.commit()
    AuditService.log(f"Expediente ID {thesis_id} avanzado a Etapa {new_stage}", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({"message": f"Etapa actualizada a {new_stage}", "stage": t.stage, "status": t.status}), 200


@thesis_bp.route('/<int:thesis_id>/turnitin', methods=['POST'])
@role_required(*INSTITUTIONAL_ROLES)
def update_turnitin(thesis_id):
    """Módulo de carga de informes de similitud/antiplagio Turnitin (Pestaña 4)."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    percentage = data.get('percentage')

    if percentage is None:
        return jsonify({"error": "Debe especificar el porcentaje de similitud"}), 400

    try:
        percentage = float(percentage)
    except ValueError:
        return jsonify({"error": "Porcentaje inválido"}), 400

    # Límite según reglamento posgrado psicología (<= 20%)
    status = 'APROBADO' if percentage <= 20.0 else 'OBSERVADO'
    t.turnitin_percentage = percentage
    t.turnitin_status = status
    if data.get('file_path'):
        t.turnitin_file_path = sanitize_string(data.get('file_path'))

    db.session.commit()
    AuditService.log(f"Reporte Turnitin registrado: {percentage}% ({status})", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": f"Reporte Turnitin guardado con éxito. Estado: {status}",
        "percentage": percentage,
        "status": status
    }), 200


@thesis_bp.route('/<int:thesis_id>/ethics', methods=['POST'])
@role_required(*INSTITUTIONAL_ROLES)
def update_ethics(thesis_id):
    """Check-list de validación ética para investigaciones en Psicología (Pestaña 4)."""
    import json
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    approved = _is_truthy(data.get('approved', False))
    checklist = data.get('checklist')

    t.ethics_approved = approved
    if checklist:
        t.ethics_checklist = json.dumps(checklist) if isinstance(checklist, (dict, list)) else str(checklist)

    db.session.commit()
    AuditService.log(f"Validación ética actualizada (Aprobado={approved})", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Validación ética registrada",
        "ethics_approved": t.ethics_approved
    }), 200


@thesis_bp.route('/<int:thesis_id>/resolution', methods=['GET'])
@token_required
def get_resolution_data(thesis_id):
    """Generador automático de plantilla de Resolución Decanal (Pestaña 2)."""
    t = Thesis.query.get_or_404(thesis_id)
    denied = _deny_unless_can_access(t)
    if denied:
        return denied
    juries_list = []
    for j in t.juries:
        teacher = j.teacher or Teacher.query.get(j.teacher_id)
        teacher_name = f"{teacher.user.first_name} {teacher.user.last_name}" if teacher and teacher.user else (teacher.teacher_code if teacher else "N/A")
        juries_list.append({
            "role": j.role,
            "name": teacher_name,
            "category": getattr(teacher, 'category', 'AUXILIAR'),
            "degree": getattr(teacher, 'academic_degree', 'Magíster')
        })

    advisor_name = t.advisor_name or "Por designar"
    if t.advisor and t.advisor.user:
        advisor_name = f"{t.advisor.user.first_name} {t.advisor.user.last_name}"

    author_name = f"{t.author.user.first_name} {t.author.user.last_name}" if t.author and t.author.user else "Tesista"
    year = t.submission_date.year if t.submission_date else datetime.utcnow().year
    res_num = t.resolution_number or f"RD-{str(t.id).zfill(3)}-{year}-D-FPSI-UNHEVAL"

    return jsonify({
        "resolution_number": res_num,
        "date": (t.resolution_date or datetime.utcnow()).strftime("%d de %B de %Y"),
        "title": t.title,
        "author": author_name,
        "student_code": t.author.student_code if t.author else "",
        "program_type": getattr(t, 'program_type', 'Maestría en Psicología') or 'Maestría en Psicología',
        "research_line": getattr(t, 'research_line', 'Psicología Clínica y de la Salud') or 'Psicología Clínica y de la Salud',
        "faculty": "Facultad de Psicología - Unidad de Posgrado",
        "university": "Universidad Nacional Hermilio Valdizán (UNHEVAL)",
        "advisor_name": advisor_name,
        "juries": juries_list
    }), 200


@thesis_bp.route('/<int:thesis_id>/meetings', methods=['GET'])
@token_required
def get_thesis_meetings(thesis_id):
    """Bitácora digital de reuniones Asesor-Tesista (Pestaña 4)."""
    from backend.models.thesis_meeting import ThesisMeeting
    denied = _deny_unless_can_access(Thesis.query.get_or_404(thesis_id))
    if denied:
        return denied
    meetings = ThesisMeeting.query.filter_by(thesis_id=thesis_id).order_by(ThesisMeeting.meeting_date.desc()).all()
    return jsonify([m.to_dict() for m in meetings]), 200


@thesis_bp.route('/<int:thesis_id>/meetings', methods=['POST'])
@token_required
def create_thesis_meeting(thesis_id):
    """Registra una sesión de asesoría en la bitácora digital (Pestaña 4)."""
    from backend.models.thesis_meeting import ThesisMeeting
    t = Thesis.query.get_or_404(thesis_id)
    denied = _deny_unless_can_access(t)
    if denied:
        return denied
    data = request.get_json() or {}
    agreement = sanitize_string(data.get('agreement', ''))
    if not agreement:
        return jsonify({"error": "Debe detallar los acuerdos o compromisos de la reunión"}), 400

    meeting_date_str = data.get('meeting_date')
    m_date = datetime.utcnow()
    if meeting_date_str:
        try:
            m_date = datetime.strptime(meeting_date_str, "%Y-%m-%d %H:%M")
        except Exception:
            try:
                m_date = datetime.strptime(meeting_date_str, "%Y-%m-%d")
            except Exception:
                pass

    role = get_request_role()
    meeting = ThesisMeeting(
        thesis_id=thesis_id,
        meeting_date=m_date,
        agreement=agreement,
        advisor_signed=(role == 'DOCENTE'),
        student_signed=(role == ROLE_ESTUDIANTE)
    )
    db.session.add(meeting)
    db.session.commit()

    return jsonify({"message": "Reunión registrada en la bitácora", "meeting": meeting.to_dict()}), 201


@thesis_bp.route('/<int:thesis_id>/meetings/<int:meeting_id>/sign', methods=['POST'])
@token_required
def sign_thesis_meeting(thesis_id, meeting_id):
    """Firma electrónica de conformidad en la bitácora de asesoría."""
    from backend.models.thesis_meeting import ThesisMeeting
    m = ThesisMeeting.query.filter_by(id=meeting_id, thesis_id=thesis_id).first_or_404()
    denied = _deny_unless_can_access(Thesis.query.get_or_404(thesis_id))
    if denied:
        return denied
    role = get_request_role()
    if role == 'DOCENTE':
        m.advisor_signed = True
    elif role == ROLE_ESTUDIANTE:
        m.student_signed = True
    else:
        m.advisor_signed = True
        m.student_signed = True

    db.session.commit()
    return jsonify({"message": "Firma electrónica registrada con éxito", "meeting": m.to_dict()}), 200


@thesis_bp.route('/<int:thesis_id>/schedule-defense', methods=['POST'])
@role_required(*INSTITUTIONAL_ROLES)
def schedule_defense(thesis_id):
    """Programación de la sustentación pública del grado (Pestaña 5)."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    defense_date_str = data.get('defense_date')
    modality = data.get('modality', 'PRESENCIAL')
    location = data.get('location', 'Auditorio de Posgrado - Facultad de Psicología')

    if not defense_date_str:
        return jsonify({"error": "La fecha y hora de sustentación son obligatorias"}), 400

    try:
        t.defense_date = datetime.strptime(defense_date_str, "%Y-%m-%d %H:%M")
    except Exception:
        try:
            t.defense_date = datetime.strptime(defense_date_str, "%Y-%m-%d")
        except Exception:
            return jsonify({"error": "Formato de fecha de sustentación inválido (YYYY-MM-DD HH:MM)"}), 400

    t.defense_modality = modality
    t.defense_location = location
    t.stage = 5 # Etapa 5: Sustentación
    db.session.commit()

    AuditService.log(f"Sustentación programada para el {t.defense_date} ({modality})", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Sustentación programada exitosamente",
        "defense_date": t.defense_date.strftime("%Y-%m-%d %H:%M"),
        "modality": t.defense_modality,
        "location": t.defense_location
    }), 200


@thesis_bp.route('/<int:thesis_id>/defense-act', methods=['POST'])
@role_required(*INSTITUTIONAL_ROLES)
def save_defense_act(thesis_id):
    """Módulo de deliberación y firma del Acta de Sustentación (Pestaña 5)."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    result = data.get('result') # UNANIMIDAD, MAYORIA, DESAPROBADO
    score = data.get('score')

    if not result or result not in ('UNANIMIDAD', 'MAYORIA', 'DESAPROBADO'):
        return jsonify({"error": "Resultado de sustentación inválido. Debe ser: UNANIMIDAD, MAYORIA o DESAPROBADO"}), 400

    # Solo un expediente con proyecto/borrador aprobado puede sustentarse.
    if (t.status or '').upper() != 'APROBADO':
        return jsonify({
            "error": "El expediente debe estar APROBADO para registrar el acta de sustentación.",
            "status": t.status,
        }), 409

    # Nota vigesimal: obligatoria si aprueba, opcional si desaprueba.
    parsed_score = None
    if score is not None and score != '':
        try:
            parsed_score = float(score)
        except (TypeError, ValueError):
            return jsonify({"error": "La nota debe ser un número."}), 400
        if parsed_score < 0 or parsed_score > DEFENSE_MAX_SCORE:
            return jsonify({"error": f"La nota debe estar entre 0 y {int(DEFENSE_MAX_SCORE)}."}), 400

    approved_result = result in ('UNANIMIDAD', 'MAYORIA')
    if approved_result:
        if parsed_score is None:
            return jsonify({"error": "Debe registrar la nota para un resultado aprobatorio."}), 400
        if parsed_score < DEFENSE_MIN_PASSING_SCORE:
            return jsonify({
                "error": f"La nota mínima aprobatoria es {int(DEFENSE_MIN_PASSING_SCORE)}; "
                         f"no es compatible con el resultado {result}."
            }), 400
    elif parsed_score is not None and parsed_score >= DEFENSE_MIN_PASSING_SCORE:
        return jsonify({
            "error": f"Una nota de {parsed_score:g} es aprobatoria; no es compatible con DESAPROBADO."
        }), 400

    if approved_result:
        # Única vía autorizada para cambiar de estado: la máquina de estados.
        try:
            ThesisStateMachine.transition(t, 'SUSTENTADO')
        except ThesisStateError as exc:
            return jsonify({"error": exc.message}), 409
        t.stage = 6 # Etapa 6: Trámite de grado y depósito
    # Si desaprueba, el expediente permanece APROBADO para poder programar una
    # nueva sustentación (no se cierra de forma terminal).

    t.defense_result = result
    t.defense_score = parsed_score
    t.defense_act_signed = True
    year = t.submission_date.year if t.submission_date else datetime.utcnow().year
    t.defense_act_number = f"ACTA-SUST-{str(t.id).zfill(4)}-{year}-FPSI"

    db.session.commit()
    AuditService.log(f"Acta de sustentación firmada: {result} (Nota: {score})", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Acta de sustentación registrada y firmada digitalmente",
        "act_number": t.defense_act_number,
        "result": t.defense_result,
        "score": t.defense_score,
        "status": t.status,
        "stage": t.stage
    }), 200


@thesis_bp.route('/<int:thesis_id>/repository', methods=['POST'])
@role_required(*INSTITUTIONAL_ROLES)
def register_repository(thesis_id):
    """Registro de depósito en Repositorio Institucional SUNEDU/RENATI (Etapa 6)."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    url = sanitize_string(data.get('repository_url', ''))

    t.repository_status = 'DEPOSITADO'
    t.repository_url = url or f"https://repositorio.unheval.edu.pe/handle/UNHEVAL/{t.id}"
    t.stage = 6
    db.session.commit()

    AuditService.log(f"Depósito en repositorio registrado: {t.repository_url}", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Depósito en Repositorio Institucional registrado con éxito",
        "repository_status": t.repository_status,
        "repository_url": t.repository_url
    }), 200
