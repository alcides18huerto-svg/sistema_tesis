from backend.extensions import db
from datetime import datetime

class Jury(db.Model):
    __tablename__ = 'juries'
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teachers.id'), nullable=False)
    role = db.Column(db.String(50), nullable=False) # PRESIDENTE, SECRETARIO, VOCAL
    assigned_date = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(50), default='ASIGNADO') # ASIGNADO, ACEPTADO, RECHAZADO
    acceptance_date = db.Column(db.DateTime, nullable=True)
    acceptance_document_id = db.Column(db.Integer, db.ForeignKey('documents.id', ondelete='SET NULL'), nullable=True)
    
    acceptance_document = db.relationship('Document', foreign_keys=[acceptance_document_id], lazy=True)
    teacher = db.relationship('Teacher', backref='juries', lazy=True)
    evaluations = db.relationship('Evaluation', backref='jury', lazy=True)

    def __repr__(self):
        return f"<Jury {self.role} for Thesis {self.thesis_id}>"
