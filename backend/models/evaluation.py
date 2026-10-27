from backend.extensions import db
from datetime import datetime

class Evaluation(db.Model):
    __tablename__ = 'evaluations'
    id = db.Column(db.Integer, primary_key=True)
    jury_id = db.Column(db.Integer, db.ForeignKey('juries.id'), nullable=False)
    status = db.Column(db.String(50), default='PENDIENTE') # PENDIENTE, APROBADO, OBSERVADO
    start_date = db.Column(db.DateTime, default=datetime.utcnow)
    due_date = db.Column(db.DateTime, nullable=False) # 15 working days logic
    completed_date = db.Column(db.DateTime, nullable=True)
    
    observations = db.relationship('Observation', backref='evaluation', lazy=True)

    def __repr__(self):
        return f"<Evaluation {self.status} by Jury {self.jury_id}>"
