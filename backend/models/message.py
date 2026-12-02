"""Mensajería de tesistas y jurados con Secretaría (con archivos adjuntos)."""
from backend.extensions import db
from datetime import datetime


class Message(db.Model):
    __tablename__ = 'messages'

    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id', ondelete='CASCADE'),
                          nullable=True, index=True)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    recipient_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    recipient_role = db.Column(db.String(20), nullable=True)  # SECRETARIA / TESISTA / JURADO
    content = db.Column(db.Text, nullable=False)
    attachment_path = db.Column(db.String(255), nullable=True)
    attachment_name = db.Column(db.String(255), nullable=True)
    is_read = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    sender = db.relationship('User', foreign_keys=[sender_id], lazy='joined')
    recipient = db.relationship('User', foreign_keys=[recipient_id], lazy='joined')

    def to_dict(self):
        return {
            'id': self.id,
            'thesis_id': self.thesis_id,
            'sender_id': self.sender_id,
            'sender_name': self._full_name(self.sender),
            'sender_role': self._role_name(self.sender),
            'recipient_id': self.recipient_id,
            'recipient_role': self.recipient_role,
            'content': self.content,
            'attachment_name': self.attachment_name,
            'has_attachment': bool(self.attachment_path),
            'is_read': bool(self.is_read),
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M') if self.created_at else None,
        }

    @staticmethod
    def _role_name(user):
        if not user:
            return None
        from backend.models.role import Role
        role = db.session.get(Role, getattr(user, 'role_id', None))
        from backend.utils.constants import canonical_role_name
        return canonical_role_name(role.name if role else None)

    @staticmethod
    def _full_name(user):
        if not user:
            return 'Usuario'
        first = getattr(user, 'first_name', '') or ''
        last = getattr(user, 'last_name', '') or ''
        return (first + ' ' + last).strip() or getattr(user, 'email', 'Usuario')
