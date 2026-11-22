from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import get_jwt, create_access_token, get_jwt_identity
from backend.services.auth_service import AuthService
from backend.services.audit_service import AuditService
from backend.services.password_reset_service import PasswordResetService
from backend.utils.decorators import token_required, get_request_user, get_request_role
from backend.utils.constants import canonical_role_name, ROLE_TESISTA
from datetime import timedelta

auth_bp = Blueprint('auth_bp', __name__)

# Mensajes de error de recuperación de contraseña
RESET_ERROR_MESSAGES = {
    'codigo_invalido': 'El código de verificación no es válido o ya expiró.',
    'codigo_expirado': 'El código de verificación expiró. Solicita uno nuevo.',
    'clave_corta': 'La nueva contraseña debe tener al menos 8 caracteres.',
}


def login():
    # Solo JSON: evita login-CSRF por formularios cross-site
    if not request.is_json and not request.form:
        return jsonify({"error": "Datos incompletos", "message": "Se requiere JSON"}), 400

    data = request.get_json(silent=True) or request.form or {}
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''

    if not email or not password:
        return jsonify({"error": "Datos incompletos", "message": "Email y contraseña requeridos"}), 400

    result, error = AuthService.authenticate(email, password)
    if error:
        code = error.get("code", "credenciales_invalidas")
        AuditService.log(
            action=f"LOGIN fallido [{code}] para {email[:80]}",
            user_id=None,
            entity_type="USER",
            entity_id=None
        )
        # 423 Locked: cuenta bloqueada temporalmente por intentos fallidos
        # 403: cuenta suspendida por la política de intentos
        # 401: credenciales inválidas (mensaje genérico)
        status = {"cuenta_bloqueada": 423, "cuenta_suspensa": 403}.get(code, 401)
        payload = {
            "error": "Autenticación fallida",
            "message": error.get("message", ""),
            "code": code,
        }
        if "retry_after" in error:
            payload["retry_after"] = error["retry_after"]
        return jsonify(payload), status

    AuditService.log(
        action="LOGIN exitoso",
        user_id=result["user"]["id"],
        entity_type="USER",
        entity_id=result["user"]["id"]
    )

    return jsonify(result), 200


def forgot_password():
    """Paso 1: envía un código de verificación al correo institucional.

    La respuesta es genérica (siempre 200) para no revelar si el correo existe.
    Se registra a nivel de app para aplicar el rate-limit del limiter.
    """
    if not request.is_json:
        return jsonify({"error": "Datos incompletos", "message": "Se requiere JSON"}), 400

    data = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip()
    if not email:
        return jsonify({"error": "Datos incompletos", "message": "El correo es requerido"}), 400

    if not PasswordResetService.is_email_configured():
        return jsonify({
            "error": "Servicio de correo no disponible",
            "message": "El envío de correos no está configurado. Contacta al administrador.",
            "code": "correo_no_configurado",
        }), 503

    PasswordResetService.request_code(email)
    AuditService.log(
        action=f"SOLICITUD recuperación contraseña para {email[:80]}",
        user_id=None,
        entity_type="USER",
        entity_id=None,
    )
    return jsonify({
        "message": "Si el correo está registrado, se envió un código de verificación."
    }), 200


def reset_password():
    """Paso 2: valida el código y establece la nueva contraseña."""
    if not request.is_json:
        return jsonify({"error": "Datos incompletos", "message": "Se requiere JSON"}), 400

    data = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip()
    code = (data.get('code') or '').strip()
    new_password = data.get('new_password') or ''

    if not email or not code or not new_password:
        return jsonify({
            "error": "Datos incompletos",
            "message": "Correo, código y nueva contraseña son requeridos",
        }), 400

    ok, error_code = PasswordResetService.reset_password(email, code, new_password)
    if not ok:
        AuditService.log(
            action=f"RESET contraseña fallido [{error_code}] para {email[:80]}",
            user_id=None,
            entity_type="USER",
            entity_id=None,
        )
        return jsonify({
            "error": "No se pudo restablecer la contraseña",
            "message": RESET_ERROR_MESSAGES.get(error_code, RESET_ERROR_MESSAGES['codigo_invalido']),
            "code": error_code,
        }), 400

    AuditService.log(
        action=f"RESET contraseña exitoso para {email[:80]}",
        user_id=None,
        entity_type="USER",
        entity_id=None,
    )
    return jsonify({"message": "Contraseña actualizada correctamente."}), 200


@auth_bp.route('/me', methods=['GET'])
@token_required
def get_current_user():
    user = get_request_user()
    role = canonical_role_name(get_request_role())
    student_code = None
    if role == ROLE_TESISTA and user:
        from backend.models.student import Student
        student = Student.query.filter_by(user_id=user.id).first()
        student_code = student.student_code if student else None
    return jsonify({
        "user_id": user.id if user else None,
        "email": user.email if user else None,
        "first_name": user.first_name if user else None,
        "last_name": user.last_name if user else None,
        "role": role,
        "student_code": student_code,
    }), 200


@auth_bp.route('/logout', methods=['POST'])
@token_required
def logout():
    """Revoca el JWT actual (blocklist por jti)."""
    jwt_data = get_jwt()
    jti = jwt_data.get('jti') if jwt_data else None
    app = current_app
    if hasattr(app, 'revoke_token'):
        app.revoke_token(jti)
    AuditService.log(
        action="LOGOUT",
        user_id=get_jwt_identity(),
        entity_type="USER",
        entity_id=None
    )
    return jsonify({"message": "Sesión cerrada y token revocado"}), 200
