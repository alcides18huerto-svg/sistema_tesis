from backend.extensions import db

class Holiday(db.Model):
    __tablename__ = 'holidays'
    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, unique=True, nullable=False)
    description = db.Column(db.String(100), nullable=False)
    # Alcance: nacional (Perú), regional (Huánuco) o institucional (UNHEVAL).
    scope = db.Column(
        db.String(20), nullable=False, default='NACIONAL',
        server_default='NACIONAL',
    )

    def to_dict(self):
        return {
            "id": self.id,
            "date": self.date.isoformat() if self.date else None,
            "description": self.description,
            "scope": self.scope or 'NACIONAL',
        }

    def __repr__(self):
        return f"<Holiday {self.date} - {self.description}>"
