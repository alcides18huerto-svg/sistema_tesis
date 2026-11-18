from backend.extensions import db
from datetime import datetime

# Etapas válidas del flujo de evaluación del jurado.
EVAL_STAGES = ('PROYECTO', 'BORRADOR', 'SUSTENTACION')

# Orden secuencial para validación de avance.
EVAL_STAGE_ORDER = {s: i for i, s in enumerate(EVAL_STAGES)}


class Evaluation(db.Model):
    __tablename__ = 'evaluations'
    id = db.Column(db.Integer, primary_key=True)
    jury_id = db.Column(db.Integer, db.ForeignKey('juries.id'), nullable=False)
    eval_stage = db.Column(db.String(20), nullable=False, default='PROYECTO')
    status = db.Column(db.String(50), default='PENDIENTE')  # PENDIENTE, EN_CURSO, APROBADO, OBSERVADO, RECHAZADO
    start_date = db.Column(db.DateTime, default=datetime.utcnow)
    due_date = db.Column(db.DateTime, nullable=False)
    completed_date = db.Column(db.DateTime, nullable=True)

    # Rúbrica de sustentación (solo se usa en eval_stage='SUSTENTACION')
    rubric_dominio = db.Column(db.Integer, nullable=True)
    rubric_metodologia = db.Column(db.Integer, nullable=True)
    rubric_defensa = db.Column(db.Integer, nullable=True)
    rubric_total = db.Column(db.Float, nullable=True)
    comments = db.Column(db.Text, nullable=True)

    observations = db.relationship('Observation', backref='evaluation', lazy=True)

    __table_args__ = (
        db.UniqueConstraint('jury_id', 'eval_stage', name='uq_evaluation_jury_stage'),
    )

    def __repr__(self):
        return f"<Evaluation {self.eval_stage}/{self.status} by Jury {self.jury_id}>"
