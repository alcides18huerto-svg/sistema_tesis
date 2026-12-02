"""Mensajería de tesistas y jurados con Secretaría, con archivos adjuntos."""
import os
import secrets
from datetime import datetime

from flask import Blueprint, request, jsonify, send_file
from werkzeug.utils import secure_filename

from backend.extensions import db
from backend.models.message import Message
from backend.models.user import User
from backend.models.student import Student
from backend.models.thesis import Thesis
from backend.models.notification import Notification
from backend.utils.decorators import token_required, get_request_user, get_request_role
from backend.utils.access_control import get_student_by_user, user_is_staff, can_access_thesis
from backend.utils.constants import ROLE_JURADO, ROLE_SECRETARIA, ROLE_TESISTA, canonical_role_name
from backend.services.audit_service import AuditService

message_bp = Blueprint('message_bp', __name__)

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'messages')
ALLOWED_EXT = {'.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.txt'}
MAX_BYTES = 150 * 1024 * 1024


def _my_thesis_ids(user, role):
    """IDs de tesis que el usuario puede ver (para aislar conversaciones)."""
    if user_is_staff(role):
        return None  # sin restricción
    if role == ROLE_TESISTA:
        student = get_student_by_user(user.id)
        if not student:
            return []
        return [t.id for t in Thesis.query.filter_by(student_id=student.id).all()]
    if role == ROLE_JURADO:
        from backend.models.jury import Jury
        from backend.models.teacher import Teacher
        teacher = Teacher.query.filter_by(user_id=user.id).first()
        if not teacher:
            return []
        return [
            row[0] for row in db.session.query(Jury.thesis_id)
            .filter_by(teacher_id=teacher.id).distinct().all()
        ]
    return []


def _visible_query(user, role):
    """Consulta base con anti-IDOR: cada usuario ve solo sus conversaciones."""
    q = Message.query
    thesis_ids = _my_thesis_ids(user, role)
    if thesis_ids is None:  # staff
        # La bandeja de Secretaría es institucional y compartida: cualquier
        # secretaria debe ver tanto la consulta como las respuestas previas.
        return q
    if not thesis_ids:
        return q.filter(db.false())
    return q.filter(
        db.or_(
            Message.thesis_id.in_(thesis_ids),
            db.and_(Message.thesis_id.is_(None),
                    db.or_(Message.sender_id == user.id, Message.recipient_id == user.id)),
        ),
        db.or_(
            Message.sender_id == user.id,
            Message.recipient_id == user.id,
            Message.recipient_role == role,
        ),
    )


def _notify(user_id, message):
    if not user_id:
        return
    db.session.add(Notification(user_id=user_id,
                                message=f"Nuevo mensaje: {message[:120]}",
                                is_read=False))


@message_bp.route('/', methods=['GET'])
@token_required
def list_messages():
    user, role = get_request_user(), get_request_role()
    q = _visible_query(user, role)
    student_raw = (request.args.get('student_id') or '').strip()
    if user_is_staff(role) and student_raw.isdigit():
        student = db.session.get(Student, int(student_raw))
        if not student:
            return jsonify([]), 200
        q = q.filter(db.or_(
            Message.sender_id == student.user_id,
            Message.recipient_id == student.user_id,
        ))
    thesis_raw = (request.args.get('thesis_id') or '').strip()
    if thesis_raw.isdigit():
        q = q.filter(Message.thesis_id == int(thesis_raw))
    rows = q.order_by(Message.created_at.asc(), Message.id.asc()).all()
    return jsonify([m.to_dict() for m in rows]), 200


@message_bp.route('/unread-count', methods=['GET'])
@token_required
def unread_count():
    user, role = get_request_user(), get_request_role()
    q = _visible_query(user, role)
    count = q.filter(Message.is_read.is_(False),
                     Message.sender_id != user.id).count()
    return jsonify({'unread_count': count}), 200


@message_bp.route('/', methods=['POST'])
@token_required
def create_message():
    user, role = get_request_user(), get_request_role()
    data = request.get_json(silent=True) if request.is_json else request.form
    data = data or {}
    content = (data.get('content') or '').strip()
    if not content:
        return jsonify({'error': 'Escriba el mensaje.'}), 400
    if len(content) > 2000:
        return jsonify({'error': 'El mensaje no puede superar 2000 caracteres.'}), 400

    thesis_raw = str(data.get('thesis_id') or '').strip()
    thesis = db.session.get(Thesis, int(thesis_raw)) if thesis_raw.isdigit() else None

    if role in (ROLE_TESISTA, ROLE_JURADO):
        if not thesis or not can_access_thesis(user, role, thesis):
            return jsonify({'error': 'Seleccione un expediente propio válido.'}), 403
        recipient_role = ROLE_SECRETARIA
        recipient_id = None
    elif user_is_staff(role):
        student_id_raw = str(data.get('student_id') or '').strip()
        recipient_id_raw = str(data.get('recipient_id') or '').strip()
        student = db.session.get(Student, int(student_id_raw)) if student_id_raw.isdigit() else None
        if student:
            recipient = db.session.get(User, student.user_id)
        elif recipient_id_raw.isdigit():
            # Compatibilidad con clientes anteriores y mensajes a jurados.
            recipient = db.session.get(User, int(recipient_id_raw))
        else:
            return jsonify({'error': 'Seleccione el tesista destinatario.'}), 400
        if not recipient:
            return jsonify({'error': 'Destinatario no encontrado.'}), 404
        from backend.models.role import Role
        recipient_role_row = db.session.get(Role, recipient.role_id)
        recipient_role = canonical_role_name(recipient_role_row.name if recipient_role_row else None)
        if recipient_role not in (ROLE_TESISTA, ROLE_JURADO):
            return jsonify({'error': 'El destinatario debe ser tesista o jurado.'}), 400
        recipient_id = recipient.id
        if student and recipient_role != ROLE_TESISTA:
            return jsonify({'error': 'El ID indicado no pertenece a un tesista.'}), 400
        if thesis:
            if not can_access_thesis(user, role, thesis):
                return jsonify({'error': 'Expediente no válido.'}), 403
            if recipient_role == ROLE_TESISTA:
                owner = Student.query.get(thesis.student_id)
                valid_recipient = bool(owner and owner.user_id == recipient.id)
            else:
                valid_recipient = can_access_thesis(recipient, ROLE_JURADO, thesis)
            if not valid_recipient:
                return jsonify({
                    'error': 'El destinatario no está asignado al expediente seleccionado.'
                }), 400
    else:
        return jsonify({'error': 'Su rol no puede enviar mensajes.'}), 403

    attachment_path = attachment_name = None
    file = request.files.get('attachment')
    if file and file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in ALLOWED_EXT:
            return jsonify({'error': 'Formato de archivo no permitido.'}), 400
        file.seek(0, os.SEEK_END)
        size = file.tell()
        file.seek(0)
        if size > MAX_BYTES:
            return jsonify({'error': 'El archivo supera 150 MB.'}), 400
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        safe = secure_filename(file.filename) or 'archivo' + ext
        attachment_name = f"{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{secrets.token_hex(6)}_{safe}"
        file.save(os.path.join(UPLOAD_DIR, attachment_name))
        attachment_path = attachment_name

    msg = Message(
        thesis_id=thesis.id if thesis else None,
        sender_id=user.id,
        recipient_id=recipient_id,
        recipient_role=recipient_role,
        content=content,
        attachment_path=attachment_path,
        attachment_name=file.filename if file and file.filename else None,
        is_read=False,
    )
    db.session.add(msg)

    # Aviso a la otra parte
    if recipient_id:
        _notify(recipient_id, content)
    else:
        from backend.models.role import Role
        staff_role = Role.query.filter(Role.name.in_(['SECRETARIA', 'secretaria'])).first()
        if staff_role:
            for staff in User.query.filter_by(role_id=staff_role.id, is_active=True).all():
                _notify(staff.id, content)

    db.session.commit()
    AuditService.log(f"Mensaje enviado (expediente {thesis.id if thesis else 'general'})",
                     entity_type='MESSAGE', entity_id=msg.id)
    return jsonify(msg.to_dict()), 201


@message_bp.route('/<int:message_id>/read', methods=['PUT'])
@token_required
def mark_read(message_id):
    user, role = get_request_user(), get_request_role()
    msg = _visible_query(user, role).filter(Message.id == message_id).first()
    if not msg:
        return jsonify({'error': 'Mensaje no encontrado.'}), 404
    msg.is_read = True
    db.session.commit()
    return jsonify({'message': 'Mensaje marcado como leído.'}), 200


@message_bp.route('/<int:message_id>/attachment', methods=['GET'])
@token_required
def download_attachment(message_id):
    user, role = get_request_user(), get_request_role()
    msg = _visible_query(user, role).filter(Message.id == message_id).first()
    if not msg or not msg.attachment_path:
        return jsonify({'error': 'Archivo no encontrado.'}), 404
    path = os.path.join(UPLOAD_DIR, msg.attachment_path)
    if not os.path.isfile(path):
        return jsonify({'error': 'Archivo no disponible.'}), 404
    return send_file(path, as_attachment=True, download_name=msg.attachment_name or 'archivo')
