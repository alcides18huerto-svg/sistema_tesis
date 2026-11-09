from backend.extensions import db
from datetime import datetime


class ThesisMember(db.Model):
    """Segundo tesista de un expediente (modalidad grupal).

    El tesista principal sigue siendo `theses.student_id`; este modelo guarda
    exclusivamente al coprotagonista para no alterar el código existente.
    """
    __tablename__ = 'thesis_members'

    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=2)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        # Un mismo tesista no puede aparecer dos veces en el mismo expediente
        # (espeja la restricción uq_thesis_member de la migración SQL).
        db.UniqueConstraint('thesis_id', 'student_id', name='uq_thesis_member'),
    )

    student = db.relationship('Student', backref='thesis_memberships', lazy=True)
    thesis = db.relationship('Thesis', backref='extra_members', lazy=True)

    def __repr__(self):
        return f"<ThesisMember thesis={self.thesis_id} student={self.student_id}>"
