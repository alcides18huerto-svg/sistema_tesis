from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import verify_jwt_in_request, get_jwt, get_jwt_identity
from backend.models.user import User
from backend.models.role import Role
from backend.extensions import db
from backend.utils.constants import canonical_role_name


def _load_active_user_with_role():
    """Carga el usuario real desde la BD y valida que esté activo.

    El rol del JWT se trata solo como caché: la autorización real se hace
    con el rol vigente en la tabla roles.
    """
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None, None
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None, None
    role = db.session.get(Role, user.role_id)
    role_name = canonical_role_name(role.name if role else None)
    return user, role_name


def role_required(*allowed_roles):
    """Decorador para proteger rutas por rol institucional UNHEVAL.

    Revalida el rol contra la base de datos en cada petición.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user, role_name = _load_active_user_with_role()
            if not user:
                return jsonify({
                    "error": "Sesión inválida",
                    "message": "Token expirado, revocado o usuario desactivado."
                }), 401
            if role_name not in allowed_roles:
                return jsonify({
                    "error": "Acceso Denegado",
                    "message": f"Se requiere uno de los siguientes roles: {', '.join(allowed_roles)}"
                }), 403
            # Inyecta el contexto real para las vistas
            request.current_user = user
            request.current_role = role_name
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def token_required(fn):
    """Exige JWT válido + usuario activo en BD. El rol se puede usar después."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user, role_name = _load_active_user_with_role()
        if not user:
            return jsonify({
                "error": "Sesión inválida",
                "message": "Token expirado, revocado o usuario desactivado."
            }), 401
        request.current_user = user
        request.current_role = role_name
        return fn(*args, **kwargs)
    return wrapper


def get_request_role():
    role = getattr(request, 'current_role', None) or (get_jwt() or {}).get('role')
    return canonical_role_name(role)


def get_request_user():
    return getattr(request, 'current_user', None)
