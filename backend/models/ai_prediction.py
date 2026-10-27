from backend.extensions import db
from datetime import datetime

class AIPrediction(db.Model):
    __tablename__ = 'ai_predictions'
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False)
    model_name = db.Column(db.String(100), nullable=False)
    prediction_result = db.Column(db.Text, nullable=False) # Can store JSON strings
    confidence_score = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f"<AIPrediction {self.model_name} for Thesis {self.thesis_id}>"
