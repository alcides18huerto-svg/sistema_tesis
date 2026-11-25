"""Flujo de Etapas Dinámico: 3 etapas secuenciales por tesis."""
from backend.extensions import db
from datetime import datetime

STAGE_DEFS = [
    (1, "PROYECTO", "Proyecto de Tesis", 1),
    (2, "BORRADOR", "Borrador de Tesis", 3),
    (3, "SUSTENTACION", "Sustentación", 5),
]
# Documentos requeridos por etapa: (tipo, etiqueta, opcional).
# El tipo debe existir en document_service.ALLOWED_TYPES.
STAGE_REQUIRED_DOCS = {
    "PROYECTO": [
        ("SOLICITUD_PROYECTO", "Solicitud dirigida al Decano / Director de Unidad de Investigación", False),
        ("CARTA_APROBACION", "Carta de aceptación del asesor", False),
        ("BOLETA_PAGO", "Comprobante de pago por derecho de inscripción de proyecto", False),
        ("CONFORMIDAD_ASESOR", "Informe de conformidad del asesor", False),
        ("PROYECTO", "Proyecto de tesis (PDF o Word)", False),
        # Condicionales: obligatorios solo cuando la etapa fue observada.
        ("PROYECTO_CORREGIDO", "Proyecto corregido (tras observaciones)", True),
        ("MATRIZ_LEVANTAMIENTO", "Matriz o carta de levantamiento de observaciones", True),
    ],
    "BORRADOR": [
        ("CONFORMIDAD_ASESOR", "Informe favorable / carta de conformidad del asesor", False),
        ("BORRADOR", "Borrador completo de la tesis (resultados, discusión, conclusiones)", False),
        ("REPORTE_SIMILITUD", "Reporte de similitud (Turnitin < 20 %–25 %)", False),
        ("CONSTANCIA_SIMILITUD", "Constancia de similitud", False),
        ("CONSTANCIA_INSTRUMENTOS", "Constancia de validación de instrumentos / recolección de datos", False),
        ("SOLICITUD_REVISION", "Solicitud de revisión del borrador", False),
        ("BORRADOR_CORREGIDO", "Borrador corregido (tras observaciones)", True),
        ("MATRIZ_LEVANTAMIENTO", "Matriz o carta de levantamiento de observaciones", True),
    ],
    "SUSTENTACION": [
        ("TESIS_FINAL", "Versión definitiva aprobada (PDF con firmas y hojas preliminares)", False),
        ("SOLICITUD_SUSTENTACION", "Solicitud de fecha y hora de sustentación", False),
        ("RECIBO_SUSTENTACION", "Recibo de pago por derecho de sustentación", False),
        ("CONSTANCIA_NO_ADEUDO", "Constancia de no adeudo (biblioteca / laboratorios)", False),
        ("CERTIFICADO_IDIOMA", "Certificado de idiomas / ofimática (si aplica)", True),
        ("DIAPOSITIVAS", "Diapositivas de exposición (opcional)", True),
        ("ACTA_SUSTENTACION", "Acta de sustentación", True),
    ],
}
STAGE_STATUSES = ("pendiente", "en_proceso", "en_revision", "completado", "observado")


class ThesisStage(db.Model):
    __tablename__ = "thesis_stages"
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey("theses.id", ondelete="CASCADE"), nullable=False, index=True)
    code = db.Column(db.String(30), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    order_index = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(20), default="pendiente")
    submitted_at = db.Column(db.DateTime, nullable=True)
    completed_at = db.Column(db.DateTime, nullable=True)
    # Plazo del tesista para subsanar cuando la etapa fue observada.
    # Se calcula con 15 días hábiles desde la fecha de la observación.
    subsanacion_due_date = db.Column(db.DateTime, nullable=True)
    validated_by_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    validated_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (
        db.UniqueConstraint("thesis_id", "order_index"),
        db.UniqueConstraint("thesis_id", "code"),
    )
    documents = db.relationship("Document", backref="thesis_stage", lazy=True)
    observations = db.relationship("StageObservation", backref="thesis_stage", lazy=True,
                                   order_by="StageObservation.created_at")
    events = db.relationship("StageEvent", backref="thesis_stage", lazy=True)

    def to_dict(self, checklist=None):
        data = {
            "id": self.id, "code": self.code, "name": self.name,
            "order": self.order_index, "status": self.status,
            "submitted_at": self.submitted_at.strftime("%Y-%m-%d %H:%M") if self.submitted_at else None,
            "completed_at": self.completed_at.strftime("%Y-%m-%d %H:%M") if self.completed_at else None,
            "subsanacion_due_date": (self.subsanacion_due_date.strftime("%Y-%m-%d %H:%M")
                                     if self.subsanacion_due_date else None),
            "validated_at": self.validated_at.strftime("%Y-%m-%d %H:%M") if self.validated_at else None,
            "documents": [{"id": d.id, "name": d.name, "type": d.type,
                           "file_path": (d.file_path or "").replace("\\", "/").split("/")[-1],
                           "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else None}
                          for d in self.documents],
            "observations": [o.to_dict() for o in self.observations],
        }
        if checklist is not None:
            data["checklist"] = checklist
        return data


class StageObservation(db.Model):
    __tablename__ = "stage_observations"
    id = db.Column(db.Integer, primary_key=True)
    thesis_stage_id = db.Column(db.Integer, db.ForeignKey("thesis_stages.id", ondelete="CASCADE"),
                                nullable=False, index=True)
    author_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    author_role = db.Column(db.String(20), nullable=False)
    category = db.Column(db.String(30), default="general")
    content = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(20), default="activa")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {"id": self.id, "author_user_id": self.author_user_id,
                "author_role": self.author_role, "category": self.category,
                "content": self.content, "status": self.status,
                "created_at": self.created_at.strftime("%Y-%m-%d %H:%M") if self.created_at else None}


class StageEvent(db.Model):
    __tablename__ = "stage_events"
    id = db.Column(db.Integer, primary_key=True)
    thesis_id = db.Column(db.Integer, db.ForeignKey("theses.id", ondelete="CASCADE"), nullable=False, index=True)
    thesis_stage_id = db.Column(db.Integer, db.ForeignKey("thesis_stages.id", ondelete="SET NULL"), nullable=True)
    actor_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    actor_role = db.Column(db.String(20), nullable=True)
    event_type = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {"id": self.id, "thesis_id": self.thesis_id, "thesis_stage_id": self.thesis_stage_id,
                "actor_user_id": self.actor_user_id, "actor_role": self.actor_role,
                "event_type": self.event_type, "description": self.description,
                "created_at": self.created_at.strftime("%Y-%m-%d %H:%M") if self.created_at else None}
