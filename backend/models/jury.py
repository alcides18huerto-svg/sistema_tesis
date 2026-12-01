from backend.extensions import db
from datetime import datetime

class Jury(db.Model):
    __tablename__ = 'juries'
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teachers.id'), nullable=False)
    role = db.Column(db.String(50), nullable=False) # PRESIDENTE, SECRETARIO, VOCAL, ACCESITARIO
    assigned_date = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(50), default='ASIGNADO') # ASIGNADO, ACEPTADO, RECHAZADO, EN_RESERVA, INCUMPLIDO, SUSTITUIDO
    acceptance_date = db.Column(db.DateTime, nullable=True)
    acceptance_document_id = db.Column(db.Integer, db.ForeignKey('documents.id', ondelete='SET NULL'), nullable=True)

    # Trazabilidad de sustitución / activación de accesitario
    replaces_jury_id = db.Column(db.Integer, db.ForeignKey('juries.id', ondelete='SET NULL'), nullable=True)
    substituted_role = db.Column(db.String(50), nullable=True)
    activated_at = db.Column(db.DateTime, nullable=True)
    activation_reason = db.Column(db.Text, nullable=True)

    acceptance_document = db.relationship('Document', foreign_keys=[acceptance_document_id], lazy=True)
    teacher = db.relationship('Teacher', backref='juries', lazy=True)
    evaluations = db.relationship('Evaluation', backref='jury', lazy=True)

    @property
    def effective_role(self) -> str:
        """Rol operativo actual (el cargo titular asumido si es accesitario activado)."""
        return (self.substituted_role or self.role or '').upper()

    @property
    def is_active_evaluator(self) -> bool:
        """True si este miembro tiene paso habilitado para ver archivos y dictaminar."""
        st = (self.status or '').upper()
        if st in ('EN_RESERVA', 'INCUMPLIDO', 'SUSTITUIDO', 'RECHAZADO'):
            return False
        if (self.role or '').upper() == 'ACCESITARIO':
            return self.activated_at is not None or self.replaces_jury_id is not None
        return True

    def __repr__(self):
        return f"<Jury {self.role} for Thesis {self.thesis_id}>"
