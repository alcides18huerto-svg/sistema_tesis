from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity, get_jwt
from datetime import datetime
import base64
import binascii
import re
from sqlalchemy.exc import IntegrityError
from backend.models.thesis import Thesis
from backend.models.thesis_member import ThesisMember
from backend.models.student import Student
from backend.models.user import User
from backend.models.teacher import Teacher
from backend.models.jury import Jury
from backend.models.role import Role
from backend.models.thesis_stage import ThesisStage, StageEvent
from backend.services.thesis_service import ThesisService
from backend.services.business_days_service import BusinessDaysService
from backend.services.evaluation_service import EvaluationService
from backend.services.document_service import (
    REQUIRED_REQUEST_TYPES,
    ALLOWED_TYPES as DOCUMENT_TYPE_LABELS,
)
from backend.services.thesis_state_machine import ThesisStateError, ThesisStateMachine
from backend.services.audit_service import AuditService
from backend.utils.decorators import token_required, role_required, get_request_user, get_request_role
from backend.utils.constants import (
    ACTIVE_JURY_STATUSES,
    canonical_role_name,
    JURY_ACCESITARIO_SLOTS,
    JURY_ROLE_ACCESITARIO,
    JURY_ROLE_ACCESITARIO_1,
    JURY_ROLE_ACCESITARIO_2,
    ROLE_ADMIN,
    ROLE_JURADO,
    ROLE_TESISTA,
    ROLE_SECRETARIA,
    THESIS_ACCESITARIOS_COUNT,
    THESIS_TOTAL_JURIES_COUNT,
    TITULAR_JURY_ROLES,
)
from backend.utils import academic_config
from backend.services.teacher_service import TeacherService, category_label
from backend.utils.validators import sanitize_string, get_extension
from backend.utils.access_control import (
    can_access_thesis,
    can_access_thesis_id,
    get_student_by_user,
    is_active_jury,
    user_is_staff,
)
from backend.extensions import db

thesis_bp = Blueprint('thesis_bp', __name__)

# Estados de tesis en los que el expediente ya no tiene plazo de revisión.
CLOSED_THESIS_STATUSES = ("APROBADO", "RECHAZADO")

# Alias legados aceptados únicamente para que clientes antiguos queden
# protegidos: ahora se convierten en accesitarios de reserva, no en
# evaluadores activos.
_LEGACY_RESERVE_ROLE_SLOTS = {
    "AUXILIAR": 1,
    "AUDITOR": 2,
}

# Un expediente en este estado ya tiene el documento enviado por el tesista
# (Secretaría ya no necesita volver a subirlo: solo designa la terna).
AUTHORIZED_THESIS_STATUS = "REGISTRADO"

# Tipos de documento que representan la tesis/proyecto enviado por el tesista.
# La Etapa 1 guarda el archivo como 'PROYECTO'; versiones previas usaban
# 'PDF_TESIS'/'WORD_TESIS'. Todos cuentan como documento de tesis.
THESIS_DOCUMENT_TYPES = (
    "PDF_TESIS",
    "WORD_TESIS",
    "PROYECTO",
    "PROYECTO_CORREGIDO",
    "BORRADOR",
    "BORRADOR_CORREGIDO",
    "TESIS_FINAL",
)


def _is_truthy(value):
    """Interpreta banderas booleanas enviadas como JSON (true, "1", "true", ...)."""
    if isinstance(value, bool):
        return value
    return str(value or "").strip().lower() in ("1", "true", "yes", "si", "sí")


def _fut_text(value, limit):
    """Normaliza un campo de texto del FUT y respeta el largo de la columna."""
    return str(value or '').strip()[:limit]


def _fut_signature(value):
    """Acepta una firma PNG/JPEG en data URL, con un máximo de 2 MB."""
    value = str(value or '').strip()
    if not value:
        return None
    match = re.fullmatch(r'data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)', value)
    if not match:
        return None
    try:
        raw = base64.b64decode(match.group(2), validate=True)
    except (ValueError, binascii.Error):
        return None
    return value if len(raw) <= 2 * 1024 * 1024 else None


def _extract_fut(data):
    """Traduce el bloque `fut` del cuerpo a columnas del expediente."""
    raw = data.get('fut')
    if not isinstance(raw, dict):
        return None
    declared = bool(raw.get('declaration'))
    return {
        'fut_request': _fut_text(raw.get('request'), 255),
        'fut_authority': _fut_text(raw.get('authority'), 255),
        'fut_applicant_type': _fut_text(raw.get('applicant_type'), 30).upper(),
        'fut_applicant_type_other': _fut_text(raw.get('applicant_type_other'), 120),
        'fut_dni': _fut_text(raw.get('dni'), 15),
        'fut_phone': _fut_text(raw.get('phone'), 30),
        'fut_address': _fut_text(raw.get('address'), 255),
        'fut_email': _fut_text(raw.get('email'), 120),
        'fut_grounds': _fut_text(raw.get('grounds'), 4000),
        'fut_place_date': _fut_text(raw.get('place_date'), 150),
        'fut_signature_name': _fut_text(raw.get('signature_name'), 150),
        'fut_signature_data': _fut_signature(raw.get('signature_data')),
        'fut_declaration': declared,
        'fut_signed_at': datetime.utcnow() if declared else None,
    }


def _apply_fut(thesis, fut):
    """Copia los campos del FUT al expediente (solo si el cliente los envió)."""
    if not fut:
        return
    for column, value in fut.items():
        setattr(thesis, column, value)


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
    """Semáforo de 15 días hábiles contados desde la asignación de la terna."""
    if _is_thesis_closed(thesis):
        return None
    if not thesis.juries:
        # Sin jurados asignados el plazo aún no ha empezado.
        return None
    current_stage = getattr(thesis, 'current_stage', 'PROYECTO') or 'PROYECTO'
    for jury in thesis.juries:
        if not is_active_jury(jury):
            continue
        stage_eval = next(
            (e for e in jury.evaluations if getattr(e, 'eval_stage', 'PROYECTO') == current_stage),
            None
        )
        evaluation = stage_eval
        if not evaluation:
            continue
        # start_date se registra al asignar la terna: ahí inicia el cómputo.
        start = evaluation.start_date or thesis.submission_date
        if not start:
            continue
        start = start.date() if hasattr(start, 'date') else start
        due = BusinessDaysService.calculate_due_date(
            start, BusinessDaysService.get_business_days_deadline())
        return BusinessDaysService.get_traffic_light_status(due)
    return None

@thesis_bp.route('/academic-config', methods=['GET'])
def get_academic_config():
    """Catálogo oficial de líneas académicas de Posgrado UNHEVAL (M2.1 y M2.2)."""
    catalog = academic_config.get_full_catalog()
    catalog['jury_settings'] = {
        'titulares_count': 3,
        'accesitarios_required': THESIS_ACCESITARIOS_COUNT,
        'accesitarios_max': THESIS_ACCESITARIOS_COUNT,
        'total_members_required': THESIS_TOTAL_JURIES_COUNT,
    }
    return jsonify(catalog), 200

@thesis_bp.route('/', methods=['GET'])
@token_required
def list_theses():
    role = canonical_role_name(get_request_role())
    user = get_request_user()
    query = Thesis.query

    teacher = None
    if role == ROLE_TESISTA:
        query = query.join(Student).filter(Student.user_id == user.id)
    elif role == 'JURADO':
        teacher = get_teacher_for(user.id)
        if not teacher:
            return jsonify([]), 200

        # Solo expedientes donde el usuario participa como jurado activo (no EN_RESERVA)
        # o asesor designado; ambos por ID, nunca por nombre.
        from sqlalchemy import or_, and_
        active_jury_membership = and_(
            Jury.teacher_id == teacher.id,
            Jury.status.in_(ACTIVE_JURY_STATUSES),
            # Un accesitario nunca entra a la bandeja solo por estar
            # ASIGNADO: necesita activación trazable y un cargo titular asumido.
            or_(
                Jury.role.in_(TITULAR_JURY_ROLES),
                and_(
                    Jury.role == JURY_ROLE_ACCESITARIO,
                    Jury.activated_at.isnot(None),
                    Jury.replaces_jury_id.isnot(None),
                    Jury.substituted_role.in_(TITULAR_JURY_ROLES),
                ),
            ),
        )
        query = query.outerjoin(Jury, Jury.thesis_id == Thesis.id).filter(
            or_(
                active_jury_membership,
                Thesis.advisor_teacher_id == teacher.id,
            )
        ).distinct()

    search = (request.args.get('search') or '').strip()
    if search:
        from sqlalchemy import or_, cast, String as SAString
        from sqlalchemy.orm import aliased
        term = f"%{search}%"
        S = aliased(Student)
        U = aliased(User)
        member_thesis_ids = db.session.query(ThesisMember.thesis_id).join(
            Student, Student.id == ThesisMember.student_id
        ).join(User, User.id == Student.user_id).filter(
            or_(
                Student.student_code.ilike(term),
                User.first_name.ilike(term),
                User.last_name.ilike(term),
            )
        )
        query = query.outerjoin(S, S.id == Thesis.student_id).outerjoin(
            U, U.id == S.user_id
        ).filter(
            or_(
                Thesis.title.ilike(term),
                Thesis.expediente_code.ilike(term),
                Thesis.cut_code.ilike(term),
                cast(Thesis.id, SAString).ilike(term),
                S.student_code.ilike(term),
                U.first_name.ilike(term),
                U.last_name.ilike(term),
                Thesis.id.in_(member_thesis_ids),
            )
        ).distinct()

    theses = query.order_by(Thesis.submission_date.desc()).all()
    result = []
    for t in theses:
        author_name = "N/A"
        if t.author and t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

        current_stage = getattr(t, 'current_stage', 'PROYECTO') or 'PROYECTO'
        my_role = None
        my_eval_status = None
        my_jury_id = None
        my_jury_status = None
        if role == ROLE_JURADO and teacher:
            has_current_evaluation = False
            for j in t.juries:
                if j.teacher_id == teacher.id and is_active_jury(j):
                    my_role = j.effective_role
                    my_jury_id = j.id
                    my_jury_status = j.status
                    # El dictamen es por etapa: no se hereda el estado de una
                    # etapa anterior. Si aún no hay evaluación de la etapa
                    # actual (p. ej. Borrador sin habilitar), queda pendiente.
                    stage_eval = next(
                        (e for e in j.evaluations
                         if getattr(e, 'eval_stage', 'PROYECTO') == current_stage),
                        None
                    )
                    my_eval_status = stage_eval.status if stage_eval else None
                    has_current_evaluation = stage_eval is not None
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
            "current_stage": getattr(t, 'current_stage', 'PROYECTO') or 'PROYECTO',
            "stage_status": getattr(t, 'stage_status', 'EN_REVISION') or 'EN_REVISION',
            "cut_code": cut,
            "program_type": getattr(t, 'program_type', 'Maestría en Psicología') or 'Maestría en Psicología',
            **academic_config.public_config(getattr(t, 'program_type', None), getattr(t, 'academic_line', None)),
            "research_line": getattr(t, 'research_line', 'Psicología Clínica y de la Salud') or 'Psicología Clínica y de la Salud',
            "turnitin_percentage": getattr(t, 'turnitin_percentage', None),
            "turnitin_status": getattr(t, 'turnitin_status', 'PENDIENTE') or 'PENDIENTE',
            "ethics_approved": bool(getattr(t, 'ethics_approved', False)),
            "resolution_number": resolution_num,
            "author": author_name,
            "student_id": t.student_id,
            "student_code": (t.author.student_code if t.author else None),
            "jury_teacher_ids": [j.teacher_id for j in t.juries if is_active_jury(j)],
            "advisor_name": t.advisor_name,
            "advisor_teacher_id": getattr(t, 'advisor_teacher_id', None),
            "formal_review_status": getattr(t, 'formal_review_status', 'PENDIENTE') or 'PENDIENTE',
            "formal_review_note": getattr(t, 'formal_review_note', None),
            "expediente_code": t.expediente_code or cut or f"EXP-{t.submission_date.year if t.submission_date else ''}-{str(t.id).zfill(3)}",
            "letter_number": t.letter_number,
            "fut": t.fut_to_dict(),
            "members": _thesis_members_payload(t),
            "modality": "GRUPAL" if (t.extra_members or []) else "INDIVIDUAL",
            "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
            "defense_date": t.defense_date.strftime("%Y-%m-%d %H:%M") if getattr(t, 'defense_date', None) else None,
            "defense_modality": getattr(t, 'defense_modality', 'PRESENCIAL') or 'PRESENCIAL',
            "defense_location": getattr(t, 'defense_location', None),
            "defense_result": getattr(t, 'defense_result', None),
            "defense_score": getattr(t, 'defense_score', None),
            "defense_act_number": getattr(t, 'defense_act_number', None),
            "defense_act_signed": bool(getattr(t, 'defense_act_signed', False)),
            "repository_status": getattr(t, 'repository_status', 'PENDIENTE') or 'PENDIENTE',
            "traffic_light": traffic_light,
            "my_role": my_role,
            "my_jury_id": my_jury_id,
            "my_jury_status": my_jury_status,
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
    stage_filter = request.args.get('stage', '').strip().upper() or None
    active_stage = stage_filter if stage_filter in ('PROYECTO', 'BORRADOR', 'SUSTENTACION') else (getattr(t, 'current_stage', None) or 'PROYECTO')
    now = datetime.utcnow()
    has_reserve_accesitario = any(
        (j.role or '').upper() == JURY_ROLE_ACCESITARIO
        and (j.status or '').upper() == 'EN_RESERVA'
        and getattr(j, 'reserve_slot', None) in JURY_ACCESITARIO_SLOTS
        for j in t.juries
    )
    for j in t.juries:
        teacher_name = "N/A"
        teacher = getattr(j, 'teacher', None) or Teacher.query.get(j.teacher_id)
        if teacher and teacher.user:
            teacher_name = f"{teacher.user.first_name} {teacher.user.last_name}"
        from backend.models.evaluation import Evaluation as EvalModel
        stage_eval = EvalModel.query.filter_by(jury_id=j.id, eval_stage=active_stage).first()
        eval_status = (
            stage_eval.status if stage_eval
            else ("EN_RESERVA" if (j.status or '').upper() == 'EN_RESERVA' else "PENDIENTE")
        )
        category = TeacherService.category_of(teacher) if teacher else 'AUXILIAR'
        active = is_active_jury(j)
        eff_role = j.effective_role
        is_overdue = bool(
            active and stage_eval and stage_eval.due_date
            and stage_eval.status in ('PENDIENTE', 'EN_CURSO')
            and now > stage_eval.due_date
        )
        can_activate = bool(
            has_reserve_accesitario
            and eff_role in ('PRESIDENTE', 'SECRETARIO', 'VOCAL')
            and (
                is_overdue
                or (j.status or '').upper() == 'RECHAZADO'
            )
            and not (stage_eval and stage_eval.status in ('APROBADO', 'RECHAZADO'))
        )
        juries_data.append({
            "jury_id": j.id,
            "teacher_id": j.teacher_id,
            "role": j.role,
            "effective_role": eff_role,
            "teacher_name": teacher_name,
            "category": category,
            "category_label": category_label(category),
            "status": j.status,
            "is_active": active,
            "is_overdue": is_overdue,
            "can_activate_accesitario": can_activate,
            "replaces_jury_id": getattr(j, 'replaces_jury_id', None),
            "substituted_role": getattr(j, 'substituted_role', None),
            "reserve_slot": getattr(j, 'reserve_slot', None),
            "activated_at": j.activated_at.strftime("%Y-%m-%d %H:%M") if getattr(j, 'activated_at', None) else None,
            "activation_reason": getattr(j, 'activation_reason', None),
            "acceptance_date": j.acceptance_date.strftime("%Y-%m-%d %H:%M") if getattr(j, 'acceptance_date', None) else None,
            "acceptance_document_id": getattr(j, 'acceptance_document_id', None),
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
            "thesis_stage_id": d.thesis_stage_id,
            "stage_code": d.thesis_stage.code if d.thesis_stage else None,
            "stage_name": d.thesis_stage.name if d.thesis_stage else None,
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

    # Identificar rol y asignación del jurado autenticado si aplica
    user = get_request_user()
    role = canonical_role_name(get_request_role())
    my_jury_data = None
    if role == 'JURADO' and user:
        teacher = get_teacher_for(user.id)
        if teacher:
            for jd in juries_data:
                if jd.get('teacher_id') == teacher.id and jd.get('is_active'):
                    my_jury_data = jd
                    break

    return jsonify({
        "id": t.id,
        "title": t.title,
        "status": t.status,
        "stage": getattr(t, 'stage', 1) or 1,
        "current_stage": getattr(t, 'current_stage', 'PROYECTO') or 'PROYECTO',
        "stage_status": getattr(t, 'stage_status', 'EN_REVISION') or 'EN_REVISION',
        "cut_code": cut,
        "program_type": getattr(t, 'program_type', 'Maestría en Psicología') or 'Maestría en Psicología',
        **academic_config.public_config(getattr(t, 'program_type', None), getattr(t, 'academic_line', None)),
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
        "fut": t.fut_to_dict(),
        "members": _thesis_members_payload(t),
        "modality": "GRUPAL" if (t.extra_members or []) else "INDIVIDUAL",
        "submission_date": t.submission_date.strftime("%Y-%m-%d %H:%M") if t.submission_date else None,
        "traffic_light": traffic_light,
        "my_jury": my_jury_data,
        "juries": juries_data,
        "documents": documents_data,
        "meetings": meetings_data,
        "has_official_pdf": any(
            str(doc.type or '').strip().upper() in THESIS_DOCUMENT_TYPES
            for doc in t.documents
        ),
        "has_similarity_report": any(doc.type == 'INFORME_SIMILITUD' for doc in t.documents)
    }), 200

def _normalize_jury_assignment(juries_list):
    """Valida la terna manual y normaliza los dos accesitarios para persistencia.

    Los cargos se eligen por Secretaría en la interfaz. La categoría del docente
    es informativa y nunca reescribe el cargo elegido.
    """
    if not isinstance(juries_list, list):
        raise ValueError("La lista de jurados debe ser un arreglo.")

    normalized = []
    claimed_slots = set()
    for index, item in enumerate(juries_list, start=1):
        if not isinstance(item, dict):
            raise ValueError(f"El integrante {index} no tiene un formato válido.")

        raw_teacher_id = item.get("teacher_id")
        if isinstance(raw_teacher_id, bool):
            raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")
        try:
            teacher_id = int(raw_teacher_id)
        except (TypeError, ValueError):
            raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")
        if teacher_id <= 0:
            raise ValueError(f"Seleccione un jurado válido para el integrante {index}.")

        raw_role = str(item.get("role") or "").strip().upper()
        reserve_slot = None
        if raw_role == JURY_ROLE_ACCESITARIO_1:
            raw_role = JURY_ROLE_ACCESITARIO
            reserve_slot = 1
        elif raw_role == JURY_ROLE_ACCESITARIO_2:
            raw_role = JURY_ROLE_ACCESITARIO
            reserve_slot = 2
        elif raw_role in _LEGACY_RESERVE_ROLE_SLOTS:
            # Clientes antiguos enviaban AUXILIAR/AUDITOR como si fueran
            # evaluadores. Se convierten en reservas sin acceso al expediente.
            reserve_slot = _LEGACY_RESERVE_ROLE_SLOTS[raw_role]
            raw_role = JURY_ROLE_ACCESITARIO
        elif raw_role == JURY_ROLE_ACCESITARIO:
            supplied_slot = item.get("reserve_slot")
            if supplied_slot in (None, ""):
                reserve_slot = next(
                    (slot for slot in JURY_ACCESITARIO_SLOTS if slot not in claimed_slots),
                    None,
                )
            else:
                try:
                    reserve_slot = int(supplied_slot)
                except (TypeError, ValueError):
                    raise ValueError("La posición del accesitario debe ser 1 o 2.")
        elif raw_role not in TITULAR_JURY_ROLES:
            raise ValueError(
                "El cargo debe ser Presidente, Secretario, Vocal, "
                "Accesitario 1 o Accesitario 2."
            )

        if raw_role == JURY_ROLE_ACCESITARIO:
            if reserve_slot not in JURY_ACCESITARIO_SLOTS:
                raise ValueError("La posición del accesitario debe ser 1 o 2.")
            claimed_slots.add(reserve_slot)
        else:
            reserve_slot = None

        normalized.append({
            "teacher_id": teacher_id,
            "role": raw_role,
            "reserve_slot": reserve_slot,
        })

    if len(normalized) != THESIS_TOTAL_JURIES_COUNT:
        raise ValueError(
            "La terna debe tener exactamente 5 integrantes: Presidente, Secretario, "
            "Vocal, Accesitario 1 y Accesitario 2."
        )

    teacher_ids = [item["teacher_id"] for item in normalized]
    if len(set(teacher_ids)) != len(teacher_ids):
        raise ValueError("Ningún jurado puede ocupar dos cargos en la misma terna.")

    titular_roles = [item["role"] for item in normalized if item["role"] != JURY_ROLE_ACCESITARIO]
    if set(titular_roles) != set(TITULAR_JURY_ROLES) or len(titular_roles) != len(TITULAR_JURY_ROLES):
        raise ValueError(
            "Debe asignar una sola vez los cargos de Presidente, Secretario y Vocal."
        )

    reserve_slots = [
        item["reserve_slot"] for item in normalized
        if item["role"] == JURY_ROLE_ACCESITARIO
    ]
    if sorted(reserve_slots) != list(JURY_ACCESITARIO_SLOTS):
        raise ValueError("Debe asignar exactamente Accesitario 1 y Accesitario 2.")

    return normalized


@thesis_bp.route('/<int:thesis_id>/assign-jury', methods=['POST'])
@role_required(ROLE_SECRETARIA)
def assign_jury(thesis_id):
    data = request.get_json() or {}
    juries_list = data.get('juries')

    if not juries_list:
        # Compatibilidad transitoria con el formato plano. Los antiguos
        # campos auxiliar/auditor pasan a ser reservas, nunca evaluadores.
        flat_members = (
            ("president_id", "PRESIDENTE"),
            ("secretary_id", "SECRETARIO"),
            ("vocal_id", "VOCAL"),
            ("accesitario1_id", JURY_ROLE_ACCESITARIO_1),
            ("accesitario2_id", JURY_ROLE_ACCESITARIO_2),
            ("auxiliar_id", JURY_ROLE_ACCESITARIO_1),
            ("auditor_id", JURY_ROLE_ACCESITARIO_2),
            ("accesitario_id", JURY_ROLE_ACCESITARIO),
        )
        juries_list = [
            {"teacher_id": data.get(field), "role": role}
            for field, role in flat_members
            if data.get(field) not in (None, "")
        ]

    try:
        juries_list = _normalize_jury_assignment(juries_list)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    thesis = Thesis.query.get(thesis_id)
    if not thesis:
        return jsonify({"error": "Expediente no encontrado"}), 404
    if str(thesis.current_stage or "PROYECTO").upper() != "PROYECTO":
        return jsonify({
            "error": (
                "La terna de jurados solo se asigna durante la Etapa 1 "
                "(Proyecto). Borrador y Sustentación conservan el mismo jurado."
            )
        }), 409
    if thesis.juries:
        return jsonify({"error": "La tesis ya tiene jurados asignados"}), 409

    teacher_ids = [item["teacher_id"] for item in juries_list]
    existing_teachers = Teacher.query.filter(Teacher.id.in_(teacher_ids)).all()
    teachers_by_id = {teacher.id: teacher for teacher in existing_teachers}
    for teacher_id in teacher_ids:
        teacher = teachers_by_id.get(teacher_id)
        if teacher is None:
            return jsonify({"error": f"El jurado con ID {teacher_id} no existe"}), 404
        teacher_user = teacher.user or User.query.get(teacher.user_id)
        teacher_role = Role.query.get(teacher_user.role_id) if teacher_user else None
        if (
            not teacher_user
            or not teacher_user.is_active
            or canonical_role_name(teacher_role.name if teacher_role else None) != ROLE_JURADO
        ):
            return jsonify({
                "error": f"El docente seleccionado ({teacher.teacher_code}) no es un jurado activo."
            }), 400

    # Esta regla se valida en el servidor, no solo en el selector de Secretaría.
    if thesis.advisor_teacher_id and int(thesis.advisor_teacher_id) in teacher_ids:
        return jsonify({
            "error": "El asesor designado no puede integrar el jurado de su propia tesis."
        }), 400

    # Modo "solo_jurados": en Mesa de Partes se adjuntan los requisitos
    # administrativos (boleta y FUT); el PDF del proyecto se presenta después,
    # cuando el asesor haya revisado el documento.
    solo_jurados = _is_truthy(data.get('solo_jurados'))
    if solo_jurados or thesis.status == AUTHORIZED_THESIS_STATUS:
        doc_types = {
            str(d.type or '').strip().upper()
            for d in thesis.documents
            if d.type
        }
        has_thesis_document = any(t in THESIS_DOCUMENT_TYPES for t in doc_types)
        missing_request_docs = [t for t in REQUIRED_REQUEST_TYPES if t not in doc_types]
        if not has_thesis_document and missing_request_docs:
            missing = ", ".join(DOCUMENT_TYPE_LABELS.get(t, t) for t in missing_request_docs)
            return jsonify({
                "error": (
                    "Al expediente le faltan documentos administrativos. "
                    f"Falta: {missing}. El tesista debe adjuntarlos desde "
                    "'Solicitar Trámite'."
                )
            }), 400

    try:
        assigned = ThesisService.assign_juries(thesis_id=thesis_id, juries_list=juries_list)
        project_stage = ThesisStage.query.filter_by(
            thesis_id=thesis.id, code="PROYECTO"
        ).first()
        if project_stage and project_stage.status == "pendiente_secretaria":
            project_stage.status = "en_revision"
            project_stage.validated_by_user_id = get_request_user().id
            project_stage.validated_at = datetime.utcnow()
            thesis.current_stage = "PROYECTO"
            thesis.stage_status = "EN_REVISION"
            db.session.add(StageEvent(
                thesis_id=thesis.id,
                thesis_stage_id=project_stage.id,
                actor_user_id=get_request_user().id,
                actor_role=get_request_role(),
                event_type="terna_asignada_revision_habilitada",
                description="Secretaría asignó los jurados y habilitó la revisión del Proyecto",
            ))
        # Avanzar a Etapa 2 y generar número de Resolución Decanal oficial.
        if getattr(thesis, 'stage', 1) < 2:
            thesis.stage = 2
        if not getattr(thesis, 'resolution_number', None):
            thesis.resolution_number = f"RD-{str(thesis.id).zfill(3)}-{datetime.utcnow().year}-D-FPSI-UNHEVAL"
            thesis.resolution_date = datetime.utcnow()
        db.session.commit()
    except ThesisStateError as exc:
        db.session.rollback()
        return jsonify({"error": exc.message}), 409
    except (ValueError, IntegrityError) as exc:
        db.session.rollback()
        return jsonify({"error": str(exc) or "No se pudo registrar la terna de jurados."}), 400

    AuditService.log(
        f"Asignación manual de {len(assigned)} jurados a tesis ID {thesis_id}",
        entity_type="THESIS",
        entity_id=thesis_id,
    )
    return jsonify({
        "message": (
            "Terna asignada: 3 titulares con evaluación activa y 2 accesitarios "
            "en reserva sin acceso hasta su activación formal."
        ),
        "count": len(assigned),
        "warnings": [],
    }), 200

# Documentos obligatorios que el tesista adjunta a la solicitud.
REQUEST_REQUIRED_DOC_TYPES = ("CARTA_APROBACION", "BOLETA_PAGO", "FUT", "PDF_TESIS")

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
            "error": f"El código del segundo tesista ({raw_code}) no corresponde a ningún tesista registrado."
        }), 404)
    if requesting_student and coauthor.id == requesting_student.id:
        return None, (jsonify({
            "error": "El segundo tesista no puede ser usted mismo."
        }), 400)
    return coauthor, None


@thesis_bp.route('/', methods=['POST'])
@role_required(ROLE_TESISTA, ROLE_SECRETARIA)
def create_thesis():
    data = request.get_json() or {}
    fut = _extract_fut(data)
    title = data.get('title')
    student_code = data.get('student_code')
    student_user_id = data.get('student_user_id')
    advisor_name = sanitize_string(data.get('advisor_name', ''))
    expediente_code = sanitize_string(data.get('expediente_code', ''))
    letter_number = sanitize_string(data.get('letter_number', ''))
    advisor_teacher, advisor_error = _resolve_advisor(data)
    if advisor_error:
        return advisor_error

    if not title or (not student_code and not student_user_id):
        return jsonify({"error": "Faltan datos obligatorios (título, ID del tesista)"}), 400

    if request_user_is_secretaria_or_admin():
        if student_user_id is not None:
            try:
                student_user_id = int(student_user_id)
            except (TypeError, ValueError):
                return jsonify({"error": "El ID del tesista debe ser un número entero válido"}), 400
            if student_user_id < 1:
                return jsonify({"error": "El ID del tesista debe ser mayor que cero"}), 400
            student = Student.query.filter_by(user_id=student_user_id).first()
        else:
            # Compatibilidad con clientes antiguos que todavía envían código.
            student = Student.query.filter_by(student_code=student_code).first()
        if not student:
            return jsonify({"error": "No existe un tesista con ese ID"}), 404
    else:
        student = Student.query.filter_by(user_id=get_jwt_identity()).first()
        if not student:
            return jsonify({"error": "Tesista no encontrado en la base de datos"}), 404
        if student_code and student_code != student.student_code:
            other = Student.query.filter_by(student_code=student_code).first()
            if other and other.id != student.id:
                return jsonify({"error": "No puede registrar una tesis para otro tesista"}), 403

    # Modalidad: individual (1 tesista) o grupal (2 tesistas).
    coauthor, coauthor_error = _resolve_coauthor(data, student)
    if coauthor_error:
        return coauthor_error

    program_type = sanitize_string(data.get('program_type', 'Maestría en Psicología')) or 'Maestría en Psicología'
    raw_line = sanitize_string(data.get('academic_line', ''))
    academic_line = raw_line if raw_line in (academic_config.LINE_M21, academic_config.LINE_M22) else academic_config.normalize_program(program_type)
    research_line = sanitize_string(data.get('research_line', 'Psicología Clínica y de la Salud')) or 'Psicología Clínica y de la Salud'
    stage = int(data.get('stage', 1)) if data.get('stage') else 1
    cut_code = sanitize_string(data.get('cut_code', ''))

    # Reintento de una solicitud incompleta: si el tesista ya tiene un
    # expediente REGISTRADO sin documentos (por ejemplo, porque falló la subida
    # de los adjuntos), se reutiliza en lugar de acumular solicitudes duplicadas.
    resume_thesis = None
    if not request_user_is_secretaria_or_admin() and coauthor is None:
        pending = (
            Thesis.query
            .filter_by(student_id=student.id, status=AUTHORIZED_THESIS_STATUS)
            .order_by(Thesis.submission_date.desc())
            .all()
        )
        pending = [t for t in pending if not t.documents]
        if expediente_code:
            resume_thesis = next(
                (t for t in pending if t.expediente_code == expediente_code), None
            )
        if resume_thesis is None and pending:
            resume_thesis = pending[0]

    # Evita un 500 por el índice único: si el número de expediente ya existe,
    # la solicitud pudo haberse enviado antes (doble clic o reintento).
    if expediente_code:
        existing = Thesis.query.filter_by(expediente_code=expediente_code).first()
        if existing and (resume_thesis is None or existing.id != resume_thesis.id):
            return jsonify({
                "error": (
                    f"Ya existe una solicitud registrada con el número de expediente "
                    f"'{expediente_code}'. Si ya la enviaste, revísala en 'Mis trámites' "
                    f"en lugar de enviarla de nuevo."
                )
            }), 409

    if resume_thesis is not None:
        resume_thesis.title = title
        if expediente_code:
            resume_thesis.expediente_code = expediente_code
        resume_thesis.letter_number = letter_number or None
        resume_thesis.program_type = program_type
        resume_thesis.academic_line = academic_line
        resume_thesis.research_line = research_line
        resume_thesis.stage = stage
        resume_thesis.advisor_teacher_id = advisor_teacher.id if advisor_teacher else None
        resume_thesis.advisor_name = (
            advisor_name or (_teacher_display_name(advisor_teacher) if advisor_teacher else None)
        )
        _apply_fut(resume_thesis, fut)
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            return jsonify({
                "error": "Ya existe otra solicitud registrada con ese número de expediente."
            }), 409
        AuditService.log(
            f"Solicitud incompleta reutilizada: {title[:30]}...",
            entity_type="THESIS", entity_id=resume_thesis.id,
        )
        return jsonify({
            "message": "Solicitud reutilizada para completar los adjuntos",
            "id": resume_thesis.id,
            "reused": True,
            "modality": "INDIVIDUAL",
            "members": _thesis_members_payload(resume_thesis),
            "fut": resume_thesis.fut_to_dict(),
        }), 200

    new_thesis = Thesis(
        title=title,
        student_id=student.id,
        status="REGISTRADO",
        stage=stage,
        academic_line=academic_line,
        program_type=program_type,
        research_line=research_line,
        cut_code=cut_code or None,
        advisor_teacher_id=advisor_teacher.id if advisor_teacher else None,
        advisor_name=advisor_name or (_teacher_display_name(advisor_teacher) if advisor_teacher else None),
        expediente_code=expediente_code or cut_code or None,
        letter_number=letter_number or None,
    )
    _apply_fut(new_thesis, fut)
    db.session.add(new_thesis)
    try:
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
    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": (
                "Ya existe una solicitud registrada con ese número de expediente "
                "o carta de aceptación. Revísala en 'Mis trámites'."
            )
        }), 409

    AuditService.log(
        f"Tesis registrada: {title[:30]}..."
        + (" (modalidad grupal con 2 tesistas)" if coauthor else " (modalidad individual)"),
        entity_type="THESIS", entity_id=new_thesis.id,
    )
    return jsonify({
        "message": "Tesis registrada exitosamente",
        "id": new_thesis.id,
        "fut": new_thesis.fut_to_dict(),
        "modality": "GRUPAL" if coauthor else "INDIVIDUAL",
        "members": [
            {"student_id": student.id, "student_code": student.student_code, "position": 1},
            *([
                {"student_id": coauthor.id, "student_code": coauthor.student_code, "position": 2}
            ] if coauthor else []),
        ],
    }), 201


@thesis_bp.route('/<int:thesis_id>', methods=['PUT'])
@role_required(ROLE_SECRETARIA, 'ADMINISTRADOR', ROLE_TESISTA)
def update_thesis(thesis_id):
    # Completa los datos del expediente (título, docente asesor y número de expediente).
    thesis = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}

    role = canonical_role_name(get_request_role())
    if role == ROLE_TESISTA:
        # El tesista registra su título y propone asesor, pero nunca puede
        # alterar el número de expediente ni los datos de control de Secretaría.
        if not can_access_thesis(get_request_user(), role, thesis):
            return jsonify({"error": "No tiene permiso para editar este expediente"}), 403
        permitidos = {'title', 'advisor_name', 'advisor_teacher_id', 'fut'}
        extra = set(data) - permitidos
        if extra:
            return jsonify({"error": "El tesista solo puede editar título, asesor propuesto y FUT"}), 403

    # El asesor se cambia por ID; `advisor_name` queda como etiqueta derivada.
    if 'advisor_teacher_id' in data:
        advisor_teacher, advisor_error = _resolve_advisor(data)
        if advisor_error:
            return advisor_error
        thesis.advisor_teacher_id = advisor_teacher.id if advisor_teacher else None
        thesis.advisor_name = (
            _teacher_display_name(advisor_teacher) if advisor_teacher
            else (sanitize_string(data.get('advisor_name')) or thesis.advisor_name)
        )
    elif 'advisor_name' in data:
        # Solo llegó la etiqueta (Secretaría confirma el nombre ya cargado en el
        # expediente). Nunca se desvincula al asesor por este camino: solo se
        # re-enlaza si el nombre coincide exactamente con un docente del directorio.
        label = sanitize_string(data.get('advisor_name')) or None
        matched = _find_teacher_by_name(label)
        if matched:
            thesis.advisor_teacher_id = matched.id
            thesis.advisor_name = _teacher_display_name(matched)
        elif label:
            thesis.advisor_name = label
    if 'expediente_code' in data:
        thesis.expediente_code = sanitize_string(data.get('expediente_code')) or None
    if 'letter_number' in data:
        thesis.letter_number = sanitize_string(data.get('letter_number')) or None
    if data.get('title'):
        thesis.title = sanitize_string(data.get('title'))
    _apply_fut(thesis, _extract_fut(data))

    db.session.commit()
    AuditService.log(f"Expediente ID {thesis_id} actualizado", entity_type="THESIS", entity_id=thesis_id)

    return jsonify({
        "message": "Expediente actualizado exitosamente",
        "id": thesis.id,
        "advisor_name": thesis.advisor_name,
        "advisor_teacher_id": thesis.advisor_teacher_id,
        "expediente_code": thesis.expediente_code,
        "letter_number": thesis.letter_number,
        "fut": thesis.fut_to_dict()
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


def _find_teacher_by_name(name):
    """Resuelve un docente por nombre completo (insensible a mayúsculas).

    Se usa cuando el cliente solo envía `advisor_name` (etiqueta libre): si el
    texto coincide con alguien del directorio se recupera el vínculo por ID;
    si no coincide, no se crea ningún vínculo (solo se actualiza la etiqueta).
    """
    target = (sanitize_string(name or '') or '').strip().lower()
    if not target:
        return None
    for teacher in Teacher.query.all():
        display = _teacher_display_name(teacher)
        if display and display.strip().lower() == target:
            return teacher
    return None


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


def _thesis_access_or_403(thesis_id):
    """Anti-IDOR: el usuario debe ser dueño, jurado/asesor o personal de Secretaría.

    Devuelve una respuesta 403 cuando no tiene permiso; None cuando sí.
    """
    if not can_access_thesis_id(get_request_user(), get_request_role(), thesis_id):
        return jsonify({"error": "No tiene permiso para acceder a este expediente"}), 403
    return None


@thesis_bp.route('/history', methods=['GET'])
@token_required
def get_my_history():
    """Historial del tesista autenticado: todas sus solicitudes, revisiones y observaciones."""
    from backend.services.student_history_service import StudentHistoryService
    role = canonical_role_name(get_request_role())
    if role != ROLE_TESISTA:
        return jsonify({"error": "Este historial es exclusivo del rol TESISTA"}), 403

    history = StudentHistoryService.get_history_for_student(get_request_user().id)
    if history is None:
        return jsonify({"error": "El usuario autenticado no tiene perfil de tesista"}), 404
    return jsonify(history), 200


@thesis_bp.route('/student/<int:student_id>/history', methods=['GET'])
@token_required
def get_student_history(student_id):
    """Historial de un tesista concreto (tesista dueño o Secretaría/Admin)."""
    from backend.services.student_history_service import StudentHistoryService

    user = get_request_user()
    role = canonical_role_name(get_request_role())
    if not StudentHistoryService.can_view(user, role, student_id):
        return jsonify({"error": "No tiene permiso para ver el historial de este tesista"}), 403

    student = Student.query.get(student_id)
    if not student:
        return jsonify({"error": "Tesista no encontrado"}), 404

    history = StudentHistoryService.get_history_for_student(student.user_id)
    if history is None:
        return jsonify({"error": "El tesista no tiene perfil válido"}), 404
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


@thesis_bp.route('/<int:thesis_id>/formal-review', methods=['POST'])
@role_required(ROLE_SECRETARIA, ROLE_ADMIN)
def formal_review(thesis_id):
    """Filtro administrativo: aprobar requisitos formales o devolver el expediente."""
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json() or {}
    action = (data.get('action') or '').strip().lower()
    if action not in ('approve', 'return'):
        return jsonify({"error": "action debe ser 'approve' o 'return'"}), 400

    reason = sanitize_string(data.get('reason', ''))[:500]
    if action == 'return' and not reason:
        return jsonify({"error": "Debe indicar el motivo de la devolución"}), 400

    t.formal_review_status = 'VALIDADO' if action == 'approve' else 'OBSERVADO'
    t.formal_review_note = reason or None
    t.formal_review_by = get_request_user().id
    t.formal_review_at = datetime.utcnow()
    db.session.commit()

    AuditService.log(
        f"Revisión formal de expediente {thesis_id}: {t.formal_review_status}"
        + (f" — {reason}" if reason else ""),
        entity_type="THESIS", entity_id=thesis_id,
    )
    return jsonify({
        "message": ("Requisitos formales aprobados; puede asignar jurado."
                    if action == 'approve' else
                    "Expediente devuelto al tesista para subsanar."),
        "formal_review_status": t.formal_review_status,
        "formal_review_note": t.formal_review_note,
    }), 200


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

    # Validación normativa de avance (documentos + conformidad de 3 jurados).
    # El stage legacy va de 1 a 6; las 3 etapas de negocio se mapean así:
    # 1-2 -> Proyecto, 3-4 -> Borrador, 5-6 -> Sustentación.
    def _etapa_negocio(n):
        return 1 if n <= 2 else (2 if n <= 4 else 3)

    from backend.services.stage_transition_service import (
        StageTransitionService, StageTransitionError,
    )
    etapa_actual = _etapa_negocio(t.stage or 1)
    etapa_nueva = _etapa_negocio(int(new_stage))
    if etapa_nueva > etapa_actual:
        try:
            StageTransitionService.validate_advance(t, etapa_actual, etapa_nueva)
        except StageTransitionError as exc:
            return jsonify({"error": exc.message}), exc.status

    t.stage = int(new_stage)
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


@thesis_bp.route('/<int:thesis_id>/subprocess-flow', methods=['GET'])
@token_required
def get_subprocess_flow(thesis_id):
    """FASE 2: estado de los 6 subprocesos SGC derivado de etapas reales."""
    t = db.session.get(Thesis, thesis_id)
    if not t:
        return jsonify({"error": "Tesis no encontrada"}), 404
    denied = _thesis_access_or_403(thesis_id)
    if denied:
        return denied
    from backend.services import subprocess_flow_service
    return jsonify(subprocess_flow_service.get_flow(t)), 200


@thesis_bp.route('/<int:thesis_id>/resolution', methods=['GET'])
@token_required
def get_resolution_data(thesis_id):
    """Generador automático de plantilla de Resolución Decanal (Pestaña 2)."""
    t = Thesis.query.get_or_404(thesis_id)
    denied = _thesis_access_or_403(thesis_id)
    if denied:
        return denied
    juries_list = []
    for j in t.juries:
        teacher = j.teacher or Teacher.query.get(j.teacher_id)
        teacher_name = f"{teacher.user.first_name} {teacher.user.last_name}" if teacher and teacher.user else (teacher.teacher_code if teacher else "N/A")
        reserve_slot = getattr(j, 'reserve_slot', None)
        role_label = (
            f"Accesitario {reserve_slot}"
            if (j.role or '').upper() == JURY_ROLE_ACCESITARIO
            and reserve_slot in JURY_ACCESITARIO_SLOTS
            else j.role
        )
        juries_list.append({
            "role": j.role,
            "role_label": role_label,
            "reserve_slot": reserve_slot,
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
        **academic_config.public_config(getattr(t, 'program_type', None), getattr(t, 'academic_line', None)),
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
    denied = _thesis_access_or_403(thesis_id)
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
    denied = _thesis_access_or_403(thesis_id)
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
    role = canonical_role_name(get_request_role())
    meeting = ThesisMeeting(
        thesis_id=thesis_id,
        meeting_date=m_date,
        agreement=agreement,
        advisor_signed=(role == 'JURADO'),
        student_signed=(role == ROLE_TESISTA)
    )
    db.session.add(meeting)
    db.session.commit()

    return jsonify({"message": "Reunión registrada en la bitácora", "meeting": meeting.to_dict()}), 201


@thesis_bp.route('/<int:thesis_id>/meetings/<int:meeting_id>/sign', methods=['POST'])
@token_required
def sign_thesis_meeting(thesis_id, meeting_id):
    """Firma electrónica de conformidad en la bitácora de asesoría."""
    from backend.models.thesis_meeting import ThesisMeeting
    denied = _thesis_access_or_403(thesis_id)
    if denied:
        return denied
    m = ThesisMeeting.query.filter_by(id=meeting_id, thesis_id=thesis_id).first_or_404()
    role = canonical_role_name(get_request_role())
    if role == ROLE_JURADO:
        m.advisor_signed = True
    elif role == ROLE_TESISTA:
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
    status = (t.status or '').strip().upper()
    current_stage = (t.current_stage or '').strip().upper()
    authorized_for_defense = (
        status == 'APROBADO'
        or current_stage == 'SUSTENTACION'
        or int(t.stage or 0) >= 5
    )
    if not authorized_for_defense:
        return jsonify({
            "error": (
                "El expediente debe encontrarse en la etapa de Sustentación "
                "antes de programar la defensa."
            ),
            "status": t.status,
            "current_stage": t.current_stage,
            "stage_status": t.stage_status,
        }), 409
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

    # Programar la defensa también habilita el dictamen final para la misma
    # terna asignada en Proyecto. Antes solo se guardaba la fecha y los jurados
    # no recibían ninguna evaluación de SUSTENTACION.
    voting_juries = EvaluationService.voting_juries(t.id)
    if t.juries and len(voting_juries) < 3:
        db.session.rollback()
        return jsonify({
            "error": (
                "La terna de jurados está incompleta. Se requieren Presidente, "
                "Secretario y Vocal para habilitar la sustentación."
            )
        }), 409
    if len(voting_juries) >= 3:
        EvaluationService._create_stage_evaluations(t, "SUSTENTACION")
        stage_row = ThesisStage.query.filter_by(
            thesis_id=t.id, code="SUSTENTACION"
        ).first()
        if stage_row:
            stage_row.status = "en_revision"
            stage_row.submitted_at = stage_row.submitted_at or datetime.utcnow()
        t.current_stage = "SUSTENTACION"
        t.stage_status = "EN_REVISION"

    db.session.commit()

    AuditService.log(f"Sustentación programada para el {t.defense_date} ({modality})", entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Sustentación programada exitosamente",
        "defense_date": t.defense_date.strftime("%Y-%m-%d %H:%M"),
        "modality": t.defense_modality,
        "location": t.defense_location,
        "evaluations_enabled": len(voting_juries) >= 3,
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

    defense_evaluations = EvaluationService.effective_voting_evaluations(
        t.id, "SUSTENTACION"
    )
    if defense_evaluations and (
            len(defense_evaluations) < 3
            or any(e.status != "APROBADO" for e in defense_evaluations)):
        return jsonify({
            "error": (
                "Los tres jurados deben aprobar la Sustentación antes de "
                "registrar y cerrar el acta."
            )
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


@thesis_bp.route('/<int:thesis_id>/withdraw', methods=['POST'])
@role_required(ROLE_TESISTA)
def withdraw_thesis(thesis_id):
    """Retiro controlado de la solicitud de tesis.
    
    Permite retirar la solicitud solo mientras ningún jurado haya
    iniciado su evaluación. Si algún jurado ya está evaluando, se
    impedirá el retiro para evitar inconsistencias en el expediente.
    """
    t = Thesis.query.get_or_404(thesis_id)
    user, role = get_request_user(), get_request_role()
    
    # Solo el titular de la tesis puede retirar su solicitud
    if role == ROLE_TESISTA:
        student = get_student_by_user(user.id)
        if not student or student.id != t.student_id:
            return jsonify({"error": "No tiene permiso para retirar este expediente."}), 403
    
    # Verificar que ningún jurado tenga una evaluación en curso
    from backend.services.evaluation_service import EvaluationService
    from backend.models.jury import Jury
    from backend.models.evaluation import Evaluation
    
    active_evaluations = Evaluation.query.filter(
        Evaluation.thesis_id == thesis_id,
        ~Evaluation.status.in_(TERMINAL_EVAL_STATUSES)
    ).all()
    
    if active_evaluations:
        # Algun jurado ya está evaluando, no permitir el retiro
        jury_names = [f"Jurado {e.jury_id}" for e in active_evaluations]
        return jsonify({
            "error": f"No se puede retirar el expediente porque ya hay evaluaciones en curso "
                     f"({', '.join(jury_names)}). Espere a que terminen o contacte a Secretaría.",
            "active_evaluations": len(active_evaluations)
        }), 409
    
    # Permitir el retiro: regresar el estado a REGISTRADO
    t.status = 'REGISTRADO'
    t.stage = 1
    t.current_stage = 'PROYECTO'
    t.stage_status = 'EN_REVISION'
    db.session.commit()
    AuditService.log(f"Solicitud de tesis retirada por el tesista (ID {thesis_id})",
                     entity_type="THESIS", entity_id=thesis_id)
    return jsonify({
        "message": "Solicitud retirada correctamente. El expediente vuelve a estado REGISTRADO.",
        "status": t.status,
        "stage": t.stage
    }), 200
