"""Crea la primera cuenta administradora sin contraseñas predeterminadas."""
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def main():
    from backend.app import create_app
    from backend.extensions import db
    from backend.models.role import Role
    from backend.models.user import User

    app = create_app()
    with app.app_context():
        role = Role.query.filter_by(name="ADMINISTRADOR").first()
        if not role:
            raise SystemExit("No existe el rol ADMINISTRADOR. Instale primero el esquema de entrega.")
        if User.query.filter_by(role_id=role.id).first():
            raise SystemExit("Ya existe un administrador. No se modificó ninguna cuenta.")
        email = input("Correo del administrador: ").strip().lower()
        first_name = input("Nombres: ").strip()
        last_name = input("Apellidos: ").strip()
        if "@" not in email or len(email) > 120 or not first_name or not last_name:
            raise SystemExit("Correo o nombres no válidos.")
        if len(first_name) > 50 or len(last_name) > 50:
            raise SystemExit("Nombres y apellidos admiten hasta 50 caracteres por campo.")
        if User.query.filter_by(email=email).first():
            raise SystemExit("Ese correo ya está registrado. No se modificó ninguna cuenta.")
        password = getpass.getpass("Contraseña nueva (mínimo 12 caracteres): ")
        confirmation = getpass.getpass("Repita la contraseña: ")
        if password != confirmation or len(password) < 12:
            raise SystemExit("Las contraseñas no coinciden o son demasiado cortas.")
        user = User(
            email=email, first_name=first_name, last_name=last_name,
            role_id=role.id, is_active=True,
        )
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        print("Administrador creado. Ingrese al portal con la contraseña elegida.")


if __name__ == "__main__":
    main()
