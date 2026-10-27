from backend.extensions import db

class Holiday(db.Model):
    __tablename__ = 'holidays'
    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, unique=True, nullable=False)
    description = db.Column(db.String(100), nullable=False)
    
    def __repr__(self):
        return f"<Holiday {self.date} - {self.description}>"
