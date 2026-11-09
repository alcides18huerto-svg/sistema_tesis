"""Pasos del flujo de cada etapa del expediente (ver workflow_definition.py)."""
from datetime import datetime
from backend.extensions import db

STEP_STATUSES = ("pendiente", "en_proceso", "completado", "observado")


class StageStep(db.Model):
    __tablename__ = "stage_steps"
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey("theses.id", ondelete="CASCADE"),
                          nullable=False, index=True)
    stage_code = db.Column(db.String(30), nullable=False)
    step_code = db.Column(db.String(40), nullable=False)
    order_index = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="pendiente")
    # Cuántas veces el jurado observó esta etapa (solo el paso de decisión).
    cycles = db.Column(db.Integer, nullable=False, default=0)
    decision = db.Column(db.String(20), nullable=True)
    # Número de resolución/acta indicado por el usuario (nunca generado).
    reference = db.Column(db.String(100), nullable=True)
    note = db.Column(db.Text, nullable=True)
    completed_by_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    completed_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint("thesis_id", "stage_code", "step_code", name="uq_stage_steps_thesis_step"),
        db.CheckConstraint("status IN ('pendiente','en_proceso','completado','observado')",
                           name="ck_stage_steps_status"),
    )

    def to_dict(self):
        from backend.services.workflow_definition import get_step
        definition = get_step(self.stage_code, self.step_code)
        return {
            "id": self.id,
            "stage_code": self.stage_code,
            "step_code": self.step_code,
            "name": definition.name if definition else self.step_code,
            "order": self.order_index,
            "status": self.status,
            "responsible_roles": list(definition.roles) if definition else [],
            "requires": list(definition.requires) if definition else [],
            "cycles": self.cycles,
            "decision": self.decision,
            "reference": self.reference,
            "note": self.note,
            "completed_at": self.completed_at.strftime("%Y-%m-%d %H:%M") if self.completed_at else None,
        }
