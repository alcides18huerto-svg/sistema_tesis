from backend.models.notification import Notification
from backend.extensions import db

class NotificationService:
    @staticmethod
    def send(user_id: int, message: str):
        try:
            notif = Notification(user_id=user_id, message=message)
            db.session.add(notif)
            db.session.commit()
            return notif
        except Exception as e:
            db.session.rollback()
            print(f"[NOTIFICATION ERROR] {e}")
            return None

    @staticmethod
    def get_user_notifications(user_id: int, unread_only: bool = False):
        query = Notification.query.filter_by(user_id=user_id)
        if unread_only:
            query = query.filter_by(is_read=False)
        return query.order_by(Notification.created_at.desc()).all()
