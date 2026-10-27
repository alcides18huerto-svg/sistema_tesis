from flask import Blueprint, request, jsonify
from backend.models.notification import Notification
from backend.services.notification_service import NotificationService
from backend.utils.decorators import token_required, get_request_user
from backend.utils.access_control import can_access_notification
from backend.extensions import db

notification_bp = Blueprint('notification_bp', __name__)


@notification_bp.route('/', methods=['GET'])
@token_required
def get_notifications():
    user = get_request_user()
    unread_only = request.args.get('unread_only', 'false').lower() == 'true'
    notifications = NotificationService.get_user_notifications(user.id, unread_only)
    result = []
    for n in notifications:
        result.append({
            "id": n.id,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at.strftime("%Y-%m-%d %H:%M") if n.created_at else None
        })
    return jsonify(result), 200


@notification_bp.route('/count', methods=['GET'])
@token_required
def get_unread_count():
    user = get_request_user()
    count = Notification.query.filter_by(user_id=user.id, is_read=False).count()
    return jsonify({"unread_count": count}), 200


@notification_bp.route('/<int:notification_id>/read', methods=['PUT'])
@token_required
def mark_as_read(notification_id):
    notif = Notification.query.get_or_404(notification_id)
    if not can_access_notification(get_request_user(), notif):
        return jsonify({"error": "No tiene permiso sobre esta notificación"}), 403
    notif.is_read = True
    db.session.commit()
    return jsonify({"message": "Notificación marcada como leída"}), 200


@notification_bp.route('/read-all', methods=['PUT'])
@token_required
def mark_all_as_read():
    user = get_request_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "Todas las notificaciones marcadas como leídas"}), 200


@notification_bp.route('/<int:notification_id>', methods=['DELETE'])
@token_required
def delete_notification(notification_id):
    notif = Notification.query.get_or_404(notification_id)
    if not can_access_notification(get_request_user(), notif):
        return jsonify({"error": "No tiene permiso sobre esta notificación"}), 403
    db.session.delete(notif)
    db.session.commit()
    return jsonify({"message": "Notificación eliminada"}), 200
