from backend.extensions import db
from datetime import datetime

class Thesis(db.Model):
    __tablename__ = 'theses'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    # Asesor designado: FK real al docente. Es la única fuente de verdad para
    # el control de acceso (antes se comparaba texto plano por nombre).
    advisor_teacher_id = db.Column(db.Integer, db.ForeignKey('teachers.id'), nullable=True)
    advisor_name = db.Column(db.String(255), nullable=True)
    expediente_code = db.Column(db.String(100), nullable=True)
    # Número de la carta de aceptación del proyecto de tesis.
    letter_number = db.Column(db.String(100), nullable=True)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    status = db.Column(db.String(50), default='REGISTRADO') # REGISTRADO, EN_REVISION, OBSERVADO, APROBADO, RECHAZADO, SUSTENTADO
    submission_date = db.Column(db.DateTime, default=datetime.utcnow)
    approval_date = db.Column(db.DateTime, nullable=True)
    file_path = db.Column(db.String(255), nullable=True)
    
    # Etapa del procedimiento de tesis según manual (1 a 6)
    stage = db.Column(db.Integer, default=1)
    # Etapa actual del flujo de evaluación de jurado (PROYECTO / BORRADOR / SUSTENTACION)
    current_stage = db.Column(db.String(20), default='PROYECTO')
    # Estado de la etapa actual (EN_REVISION, OBSERVADO, APROBADO, RECHAZADO)
    stage_status = db.Column(db.String(20), default='EN_REVISION')
    # Filtro administrativo de Secretaría (requisitos formales, antes del jurado)
    formal_review_status = db.Column(db.String(20), default='PENDIENTE')
    formal_review_note = db.Column(db.Text, nullable=True)
    formal_review_by = db.Column(db.Integer, nullable=True)
    formal_review_at = db.Column(db.DateTime, nullable=True)
    # Código Único de Trámite (CUT)
    cut_code = db.Column(db.String(50), nullable=True)
    # Línea Académica Oficial SGC: 'M2.1' (Maestrías y Doctorados) o 'M2.2' (Segunda Especialidad)
    academic_line = db.Column(db.String(10), default='M2.1', nullable=True)
    # Programa de posgrado (ej: 'Maestría en Psicología', 'Segunda Especialidad en Psicología Clínica')
    program_type = db.Column(db.String(150), default='Maestría en Psicología')
    # Línea de investigación de Posgrado
    research_line = db.Column(db.String(150), default='Psicología Clínica y de la Salud')
    # Control antiplagio (Turnitin)
    turnitin_percentage = db.Column(db.Float, nullable=True)
    turnitin_status = db.Column(db.String(50), default='PENDIENTE') # PENDIENTE, APROBADO, OBSERVADO
    turnitin_file_path = db.Column(db.String(255), nullable=True)
    # Control de ética psicológica
    ethics_approved = db.Column(db.Boolean, default=False)
    ethics_checklist = db.Column(db.Text, nullable=True)
    # Resolución Decanal
    resolution_number = db.Column(db.String(100), nullable=True)
    resolution_date = db.Column(db.DateTime, nullable=True)
    # Sustentación pública
    defense_date = db.Column(db.DateTime, nullable=True)
    defense_modality = db.Column(db.String(50), default='PRESENCIAL') # PRESENCIAL, ZOOM, TEAMS
    defense_location = db.Column(db.String(255), nullable=True)
    defense_result = db.Column(db.String(50), nullable=True) # UNANIMIDAD, MAYORIA, DESAPROBADO, PENDIENTE
    defense_score = db.Column(db.Float, nullable=True)
    defense_act_number = db.Column(db.String(100), nullable=True)
    defense_act_signed = db.Column(db.Boolean, default=False)
    # Grado y Repositorio Institucional (SUNEDU/RENATI)
    repository_status = db.Column(db.String(50), default='PENDIENTE') # PENDIENTE, DEPOSITADO
    repository_url = db.Column(db.String(255), nullable=True)

    # Relationships
    documents = db.relationship('Document', backref='thesis', lazy=True)
    juries = db.relationship('Jury', backref='thesis', lazy=True)
    advisor = db.relationship('Teacher', foreign_keys=[advisor_teacher_id],
                              backref=db.backref('advised_theses', lazy=True))

    def get_academic_line(self) -> str:
        """Devuelve la línea académica oficial ('M2.1' o 'M2.2')."""
        if self.academic_line in ('M2.1', 'M2.2'):
            return self.academic_line
        from backend.utils import academic_config
        return academic_config.normalize_program(self.program_type)

    def get_deliverable_name(self, stage_key: str) -> str:
        """Devuelve la denominación oficial del entregable según la línea."""
        from backend.utils import academic_config
        return academic_config.deliverable_name(self.get_academic_line(), stage_key)

    def get_award_name(self) -> str:
        """Devuelve la denominación del grado o título a otorgar."""
        from backend.utils import academic_config
        return academic_config.result_label(self.program_type)

    def __repr__(self):
        return f"<Thesis {self.title}>"
