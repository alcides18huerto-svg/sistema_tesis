from backend.extensions import db
from datetime import datetime

class ThesisMeeting(db.Model):
    """
    Bitácora digital de reuniones Asesor-Tesista (Etapa 4 / Pestaña 4 del Manual).
    Registra fechas, acuerdos y firmas electrónicas de conformidad.
    """
    __tablename__ = 'thesis_meetings'

    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id', ondelete='CASCADE'), nullable=False)
    meeting_date = db.Column(db.DateTime, default=datetime.utcnow)
    agreement = db.Column(db.Text, nullable=False)
    advisor_signed = db.Column(db.Boolean, default=False)
    student_signed = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    thesis = db.relationship('Thesis', backref=db.backref('meetings', lazy=True, cascade='all, delete-orphan'))

    def to_dict(self):
        return {
            'id': self.id,
            'thesis_id': self.thesis_id,
            'meeting_date': self.meeting_date.strftime('%Y-%m-%d %H:%M') if self.meeting_date else None,
            'agreement': self.agreement,
            'advisor_signed': bool(self.advisor_signed),
            'student_signed': bool(self.student_signed),
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M') if self.created_at else None
        }

    def __repr__(self):
        return f"<ThesisMeeting {self.id} for Thesis {self.thesis_id}>"

