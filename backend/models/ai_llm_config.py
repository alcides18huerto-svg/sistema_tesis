"""
Configuración del asistente de revisión de tesis con IA externa (LLM).
-----------------------------------------------------------------------
Una sola fila (id=1) con la conexión "OpenAI-compatible" que usa el panel
de administración para revisar tesis con un modelo de lenguaje externo.

La API key se guarda cifrada (Fernet) en `api_key_enc`; nunca se expone
completa por la API (solo una máscara).
"""

from datetime import datetime

from backend.extensions import db


class AILLMConfig(db.Model):
    __tablename__ = 'ai_llm_config'

    id = db.Column(db.Integer, primary_key=True)
    # URL base del proveedor compatible con OpenAI (sin barra final), p.ej.
    # https://api.openai.com/v1, https://api.groq.com/openai/v1
    base_url = db.Column(db.String(255), nullable=False, default='https://api.openai.com/v1')
    # API key cifrada con Fernet (nunca en texto plano).
    api_key_enc = db.Column(db.Text, nullable=True)
    # Identificador del modelo, p.ej. gpt-4o-mini, llama-3.3-70b-versatile.
    model_name = db.Column(db.String(120), nullable=False, default='gpt-4o-mini')
    # Habilita/deshabilita el asistente sin borrar la configuración.
    enabled = db.Column(db.Boolean, nullable=False, default=False)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow,
                           onupdate=datetime.utcnow)
    updated_by = db.Column(db.Integer, nullable=True)

    def to_public_dict(self, api_key_masked: str = None):
        """Representación segura: la key solo como máscara."""
        return {
            "base_url": self.base_url,
            "model": self.model_name,
            "enabled": bool(self.enabled),
            "api_key_masked": api_key_masked,
            "api_key_set": bool(self.api_key_enc),
            "updated_at": self.updated_at.isoformat(timespec='seconds') if self.updated_at else None,
            "updated_by": self.updated_by,
        }
