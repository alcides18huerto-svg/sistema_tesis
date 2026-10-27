from backend.extensions import db

class Student(db.Model):
    __tablename__ = 'students'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    student_code = db.Column(db.String(20), unique=True, nullable=False)
    faculty = db.Column(db.String(100), nullable=False)
    school = db.Column(db.String(100), nullable=False)
    
    user = db.relationship('User', backref=db.backref('student_profile', uselist=False))
    theses = db.relationship('Thesis', backref='author', lazy=True)

    def __repr__(self):
        return f"<Student {self.student_code}>"
