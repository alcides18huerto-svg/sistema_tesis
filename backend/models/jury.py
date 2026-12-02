from backend.extensions import db
from datetime import datetime
from backend.utils.constants import (
    ACTIVE_JURY_STATUSES,
    TITULAR_JURY_ROLES,
    is_accesitario_role,
)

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
    # Posición del accesitario en la resolución (1 o 2). Los titulares la
    # conservan en NULL; el rol persistido de ambos suplentes es ACCESITARIO.
    reserve_slot = db.Column(db.SmallInteger, nullable=True)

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
        if st not in ACTIVE_JURY_STATUSES:
            return False
        role = (self.role or '').upper()
        if is_accesitario_role(role):
            # Un suplente solo obtiene permisos tras una activación trazable.
            return (
                self.activated_at is not None
                and self.replaces_jury_id is not None
                and self.effective_role in TITULAR_JURY_ROLES
            )
        # Las nuevas ternas solo habilitan cargos titulares. Roles desconocidos
        # o históricos no pueden convertirse en evaluadores por accidente.
        return role in TITULAR_JURY_ROLES

    def __repr__(self):
        return f"<Jury {self.role} for Thesis {self.thesis_id}>"
