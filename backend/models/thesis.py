from backend.extensions import db
from datetime import datetime

class Thesis(db.Model):
    __tablename__ = 'theses'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    advisor_name = db.Column(db.String(255), nullable=True)
    expediente_code = db.Column(db.String(100), nullable=True)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    status = db.Column(db.String(50), default='REGISTRADO') # REGISTRADO, EN_REVISION, OBSERVADO, APROBADO, RECHAZADO
    submission_date = db.Column(db.DateTime, default=datetime.utcnow)
    approval_date = db.Column(db.DateTime, nullable=True)
    file_path = db.Column(db.String(255), nullable=True)
    
    # Relationships
    documents = db.relationship('Document', backref='thesis', lazy=True)
    juries = db.relationship('Jury', backref='thesis', lazy=True)

    def __repr__(self):
        return f"<Thesis {self.title}>"
