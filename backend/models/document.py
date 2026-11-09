from backend.extensions import db
from datetime import datetime

class Document(db.Model):
    __tablename__ = 'documents'
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey('theses.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    type = db.Column(db.String(50)) # e.g., 'PDF_TESIS', 'CARTA_APROBACION', 'INFORME_SIMILITUD'
    file_path = db.Column(db.String(255), nullable=False)
    # Hash SHA-256 para validación de integridad del archivo subido.
    thesis_stage_id = db.Column(db.Integer, db.ForeignKey('thesis_stages.id', ondelete='SET NULL'), nullable=True, index=True)
    file_hash = db.Column(db.String(64), nullable=True)
    mime_type = db.Column(db.String(120), nullable=True)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f"<Document {self.name}>"
