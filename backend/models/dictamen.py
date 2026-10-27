from backend.extensions import db
from datetime import datetime

class Dictamen(db.Model):
    __tablename__ = 'dictamenes'
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False, unique=True)
    document_path = db.Column(db.String(255), nullable=False)
    issued_date = db.Column(db.DateTime, default=datetime.utcnow)
    result = db.Column(db.String(50), nullable=False) # APROBADO, RECHAZADO
    
    def __repr__(self):
        return f"<Dictamen {self.result} for Thesis {self.thesis_id}>"
