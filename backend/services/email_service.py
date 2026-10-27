"""Envío de correos institucionales vía SMTP.

La configuración se toma de las variables SMTP_* (ver backend/config.py).
Si el servidor SMTP no está configurado, `is_configured()` devuelve False y
las rutas de recuperación avisan en lugar de intentar enviar.
"""
import logging
import smtplib
from email.message import EmailMessage

from flask import current_app

logger = logging.getLogger(__name__)


class EmailService:
    @staticmethod
    def is_configured() -> bool:
        cfg = current_app.config
        return bool(cfg.get('SMTP_HOST') and cfg.get('SMTP_FROM'))

    @staticmethod
    def send(to_email: str, subject: str, body_text: str, body_html: str = None) -> bool:
        """Envía un correo. Devuelve True si se entregó al servidor SMTP."""
        if not EmailService.is_configured():
            logger.warning('SMTP no configurado: no se envió el correo a %s', to_email)
            return False

        cfg = current_app.config
        msg = EmailMessage()
        msg['Subject'] = subject
        msg['From'] = cfg['SMTP_FROM']
        msg['To'] = to_email
        msg.set_content(body_text)
        if body_html:
            msg.add_alternative(body_html, subtype='html')

        try:
            with smtplib.SMTP(cfg['SMTP_HOST'], cfg['SMTP_PORT'], timeout=cfg.get('SMTP_TIMEOUT', 10)) as smtp:
                smtp.ehlo()
                if cfg.get('SMTP_USE_TLS'):
                    smtp.starttls()
                    smtp.ehlo()
                if cfg.get('SMTP_USER'):
                    smtp.login(cfg['SMTP_USER'], cfg.get('SMTP_PASSWORD') or '')
                smtp.send_message(msg)
            return True
        except Exception:
            logger.exception('Error enviando correo a %s', to_email)
            return False

    @staticmethod
    def send_verification_code(to_email: str, code: str, ttl_minutes: int) -> bool:
        subject = 'Código de verificación - Sistema de Tesis UNHEVAL'
        body_text = (
            'Solicitaste restablecer tu contraseña en el Sistema de Tesis UNHEVAL.\n\n'
            f'Tu código de verificación es: {code}\n\n'
            f'El código vence en {ttl_minutes} minutos. '
            'Si no solicitaste este cambio, ignora este mensaje.\n\n'
            'Universidad Nacional Hermilio Valdizán'
        )
        body_html = f"""
        <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:520px;margin:0 auto">
          <div style="background:#00703c;color:#fff;padding:18px 22px;border-radius:10px 10px 0 0">
            <h2 style="margin:0;font-size:18px">Sistema de Tesis UNHEVAL</h2>
          </div>
          <div style="border:1px solid #e2e8f0;border-top:0;padding:22px;border-radius:0 0 10px 10px">
            <p style="margin:0 0 14px">Solicitaste restablecer tu contraseña. Usa este código de verificación:</p>
            <p style="font-size:30px;font-weight:800;letter-spacing:6px;color:#00703c;margin:0 0 14px">{code}</p>
            <p style="margin:0 0 14px;color:#475569">El código vence en {ttl_minutes} minutos.</p>
            <p style="margin:0;color:#94a3b8;font-size:12px">Si no solicitaste este cambio, ignora este mensaje.</p>
          </div>
        </div>
        """
        return EmailService.send(to_email, subject, body_text, body_html)
