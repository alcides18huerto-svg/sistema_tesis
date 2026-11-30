import os
import sys
# Asegurar que la raíz del proyecto esté en sys.path para importaciones 'backend.*'
_root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if _root_dir not in sys.path:
    sys.path.insert(0, _root_dir)

import logging
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_jwt_extended import get_jwt, get_jwt_identity
from backend.config import Config
from backend.extensions import db, migrate, ma, jwt, cors

logger = logging.getLogger(__name__)

# Blocklist de JWT revocados (logout / desactivación). La fuente de verdad es la
# tabla persistente `revoked_tokens`; el set en memoria es solo un fallback ante
# un error de BD (por ejemplo, una migración aún no aplicada).
_REVOKED_JTI_FALLBACK = set()


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # En producción nunca debug
    app.debug = bool(app.config.get('DEBUG', False))
    app.config['PROPAGATE_EXCEPTIONS'] = False

    # Inicializar extensiones
    db.init_app(app)
    migrate.init_app(app, db)
    ma.init_app(app)
    jwt.init_app(app)

    origins = app.config.get('CORS_ORIGINS') or ['http://localhost']
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": origins}},
        supports_credentials=False,
        vary_header=True,
    )

    limiter = Limiter(
        key_func=get_remote_address,
        app=app,
        default_limits=[],
        storage_uri="memory://",
    )
    app.extensions['limiter'] = limiter

    # ── Seguridad: revocación de tokens ─────────────────────────────────────
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload.get('jti')
        if not jti:
            return False
        try:
            from backend.models.revoked_token import RevokedToken
            return db.session.get(RevokedToken, jti) is not None
        except Exception:  # noqa: BLE001 — la BD puede no tener aún la tabla
            db.session.rollback()
            logger.warning("Blocklist persistente no disponible; usando fallback en memoria")
            return jti in _REVOKED_JTI_FALLBACK

    def revoke_token(jti: str):
        if not jti:
            return
        _REVOKED_JTI_FALLBACK.add(jti)
        try:
            from backend.models.revoked_token import RevokedToken
            # La fecha de caducidad es informativa: si no hay contexto JWT,
            # se omite igualmente y la revocación se persiste.
            expires_at = None
            try:
                claims = get_jwt() or {}
                exp = claims.get('exp')
                if exp:
                    expires_at = datetime.utcfromtimestamp(exp)
            except Exception:  # noqa: BLE001
                pass
            if not db.session.get(RevokedToken, jti):
                db.session.add(RevokedToken(jti=jti, expires_at=expires_at))
                db.session.commit()
        except Exception:  # noqa: BLE001
            db.session.rollback()
            logger.warning("No se pudo persistir el token revocado %s", jti)

    def clear_revoked_tokens():
        _REVOKED_JTI_FALLBACK.clear()
        try:
            from backend.models.revoked_token import RevokedToken
            db.session.query(RevokedToken).delete()
            db.session.commit()
        except Exception:  # noqa: BLE001
            db.session.rollback()

    app.revoke_token = revoke_token
    app.clear_revoked_tokens = clear_revoked_tokens

    # ── Headers de seguridad en toda respuesta API ──────────────────────────
    @app.after_request
    def set_security_headers(response):
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'DENY')
        response.headers.setdefault('Referrer-Policy', 'no-referrer')
        response.headers.setdefault('X-Permitted-Cross-Domain-Policies', 'none')
        if request.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
            response.headers['Pragma'] = 'no-cache'
        return response

    # ── Errores genéricos (sin stack traces) ────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Recurso no encontrado"}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"error": "Método no permitido"}), 405

    @app.errorhandler(413)
    def payload_too_large(e):
        return jsonify({"error": "El archivo o cuerpo supera el tamaño máximo permitido"}), 413

    @app.errorhandler(500)
    def internal_error(e):
        logger.exception("Error interno no controlado")
        return jsonify({"error": "Error interno del servidor"}), 500

    # Helper para obtener el rol real desde BD (no solo el claim del JWT)
    def get_current_user_context():
        """Retorna (user, role_name, error_response)."""
        from backend.models.user import User
        from backend.models.role import Role
        identity = get_jwt_identity()
        try:
            user_id = int(identity)
        except (TypeError, ValueError):
            return None, None, (jsonify({"error": "Token inválido"}), 401)
        user = db.session.get(User, user_id)
        if not user or not user.is_active:
            return None, None, (jsonify({"error": "Sesión inválida o usuario desactivado"}), 401)
        role = db.session.get(Role, user.role_id)
        role_name = role.name if role else None
        return user, role_name, None

    app.get_current_user_context = get_current_user_context

    # ── Rutas Base ───────────────────────────────────────────────────────────
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({
            "status": "ok",
            "system": "SISTEMA-TESIS-UNHEVAL",
            "version": "1.0.0",
            "message": "API Backend UNHEVAL operativa"
        }), 200

    # Registrar Blueprints
    from backend.routes.auth_routes import (
        auth_bp,
        login as login_view,
        forgot_password as forgot_password_view,
        reset_password as reset_password_view,
    )
    # Rate-limit del login: el decorador debe envolver a la vista al registrarse.
    # Registramos /api/auth/login a nivel de app porque auth_bp es singleton
    # (no admite add_url_rule tras haber sido registrado en otra app).
    login_rule = f"{app.config.get('MAX_LOGIN_ATTEMPTS_PER_MINUTE', 5)} per minute"
    app.add_url_rule(
        '/api/auth/login',
        'api_login',
        limiter.limit(login_rule)(login_view),
        methods=['POST'],
    )

    # Recuperación de contraseña (también con rate-limit a nivel de app).
    forgot_rule = f"{app.config.get('MAX_FORGOT_ATTEMPTS_PER_MINUTE', 5)} per minute"
    reset_rule = f"{app.config.get('MAX_RESET_ATTEMPTS_PER_MINUTE', 10)} per minute"
    app.add_url_rule(
        '/api/auth/forgot-password',
        'api_forgot_password',
        limiter.limit(forgot_rule)(forgot_password_view),
        methods=['POST'],
    )
    app.add_url_rule(
        '/api/auth/reset-password',
        'api_reset_password',
        limiter.limit(reset_rule)(reset_password_view),
        methods=['POST'],
    )

    from backend.routes.thesis_routes import thesis_bp
    from backend.routes.calendar_routes import calendar_bp
    from backend.routes.ai_routes import ai_bp
    from backend.routes.user_routes import user_bp
    from backend.routes.document_routes import document_bp
    from backend.routes.evaluation_routes import evaluation_bp
    from backend.routes.jury_routes import jury_bp
    from backend.routes.notification_routes import notification_bp
    from backend.routes.message_routes import message_bp
    from backend.routes.observation_routes import observation_bp
    from backend.routes.report_routes import report_bp
    from backend.routes.stage_routes import stage_bp

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(thesis_bp, url_prefix='/api/theses')
    app.register_blueprint(calendar_bp, url_prefix='/api/calendar')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')
    app.register_blueprint(user_bp, url_prefix='/api/users')
    app.register_blueprint(document_bp, url_prefix='/api/documents')
    app.register_blueprint(evaluation_bp, url_prefix='/api/evaluations')
    app.register_blueprint(jury_bp, url_prefix='/api/juries')
    app.register_blueprint(notification_bp, url_prefix='/api/notifications')
    app.register_blueprint(message_bp, url_prefix='/api/messages')
    app.register_blueprint(observation_bp, url_prefix='/api/observations')
    app.register_blueprint(report_bp, url_prefix='/api/reports')
    app.register_blueprint(stage_bp, url_prefix='/api/stages')

    return app


if __name__ == '__main__':
    from dotenv import load_dotenv
    load_dotenv(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '.env')))
    debug = os.environ.get('FLASK_DEBUG', '0').strip().lower() in ('1', 'true', 'yes')
    host = os.environ.get('FLASK_HOST', '0.0.0.0')
    port = int(os.environ.get('FLASK_PORT', '5000'))
    app = create_app()
    app.run(host=host, port=port, debug=debug)
