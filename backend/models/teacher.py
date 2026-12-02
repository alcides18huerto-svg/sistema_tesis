from backend.extensions import db

class Teacher(db.Model):
    __tablename__ = 'teachers'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    teacher_code = db.Column(db.String(20), unique=True, nullable=False)
    department = db.Column(db.String(100), nullable=False)
    academic_degree = db.Column(db.String(50))
    # Categoría docente referencial. Secretaría asigna manualmente el cargo
    # dentro de cada terna; la categoría no determina Presidente/Secretario/
    # Vocal ni la posición de accesitario.
    # NULL en filas antiguas = AUXILIAR (ver TeacherService.normalize_category).
    category = db.Column(db.String(20), nullable=True, server_default='AUXILIAR')
    # Especialidad / Línea de investigación en Psicología
    research_line = db.Column(db.String(150), default='Psicología Clínica y de la Salud')
    # Capacidad máxima de tutorías para evitar sobrecarga docente
    max_advising_capacity = db.Column(db.Integer, default=5)

    user = db.relationship('User', backref=db.backref('teacher_profile', uselist=False))

    def __repr__(self):
        return f"<Teacher {self.teacher_code}>"
