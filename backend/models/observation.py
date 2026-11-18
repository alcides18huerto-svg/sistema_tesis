from backend.extensions import db
from datetime import datetime

class Observation(db.Model):
    __tablename__ = 'observations'
    id = db.Column(db.Integer, primary_key=True)
    evaluation_id = db.Column(db.Integer, db.ForeignKey('evaluations.id'), nullable=False)
    description = db.Column(db.Text, nullable=False)
    page_number = db.Column(db.Integer, nullable=True)
    line_number = db.Column(db.Integer, nullable=True)
    eval_stage = db.Column(db.String(20), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(50), default='ACTIVA')  # ACTIVA, RESUELTA

    def __repr__(self):
        return f"<Observation {self.id} for Evaluation {self.evaluation_id}>"
