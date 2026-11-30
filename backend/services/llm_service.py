"""
Servicio del asistente de revisión de tesis con IA externa (LLM).
------------------------------------------------------------------
- Lee/guarda la configuración de conexión (tabla ai_llm_config).
- La API key se cifra con Fernet (clave derivada de SECRET_KEY).
- Llama a cualquier endpoint compatible con OpenAI (/chat/completions)
  usando solo la librería estándar (urllib), sin dependencias extra.
"""

import base64
import hashlib
import ipaddress
import json
import os
import socket
import urllib.error
import urllib.request
from datetime import datetime
from urllib.parse import urlparse

from cryptography.fernet import Fernet, InvalidToken

from backend.extensions import db
from backend.models.ai_llm_config import AILLMConfig

DEFAULT_BASE_URL = 'https://api.openai.com/v1'
DEFAULT_MODEL = 'gpt-4o-mini'
REQUEST_TIMEOUT = 90  # segundos


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Evita que un proveedor redirija la petición (con la API key) a otro host."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, 'Redirect no permitido', headers, fp)


_OPENER = urllib.request.build_opener(_NoRedirect)


def validate_provider_url(url: str) -> str | None:
    """Bloquea SSRF: solo hosts públicos (se permite loopback para proveedores locales)."""
    parsed = urlparse((url or '').strip())
    if parsed.scheme not in ('http', 'https') or not parsed.hostname:
        return 'La URL base debe ser http(s) válida.'
    try:
        addresses = socket.getaddrinfo(parsed.hostname, None)
    except socket.gaierror:
        return 'No se pudo resolver el host del proveedor IA.'
    for info in addresses:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_loopback:
            continue
        if ip.is_private or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return 'El host del proveedor IA resuelve a una dirección interna no permitida.'
    return None
MAX_PROMPT_CHARS = 60000  # tope de texto de tesis enviado al modelo


class LLMError(Exception):
    """Error controlado del proveedor IA externo (mensaje apto para el usuario)."""


# ── Cifrado de la API key ──────────────────────────────────────────────────

def _fernet() -> Fernet:
    """Clave Fernet derivada deterministamente de SECRET_KEY (obligatoria)."""
    secret = os.environ.get('SECRET_KEY', '')
    if not secret:
        raise LLMError(
            "No se puede cifrar la API key: la variable SECRET_KEY no está "
            "configurada. Defínela en .env antes de usar el asistente IA."
        )
    digest = hashlib.sha256(secret.encode('utf-8')).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_key(plain: str) -> str:
    return _fernet().encrypt(plain.encode('utf-8')).decode('ascii')


def decrypt_key(encoded: str) -> str:
    try:
        return _fernet().decrypt(encoded.encode('ascii')).decode('utf-8')
    except (InvalidToken, ValueError, TypeError):
        raise LLMError("La API key guardada no es legible. Vuelva a guardarla.")


def mask_key(plain: str) -> str:
    """Máscara segura: sk-abc…xyz (últimos 4)."""
    if not plain:
        return None
    if len(plain) <= 8:
        return '*' * len(plain)
    return f"{plain[:4]}{'*' * min(12, len(plain) - 8)}{plain[-4:]}"


# ── Persistencia (tabla única id=1, creación idempotente) ──────────────────

def _ensure_table():
    """Crea la tabla si no existe (equivale a la migración SQL)."""
    try:
        AILLMConfig.__table__.create(bind=db.engine, checkfirst=True)
    except Exception:  # noqa: BLE001 — sin permisos u otro error: se verá al consultar
        db.session.rollback()


def get_config() -> AILLMConfig:
    _ensure_table()
    cfg = db.session.get(AILLMConfig, 1)
    if not cfg:
        cfg = AILLMConfig(
            id=1,
            base_url=DEFAULT_BASE_URL,
            model_name=DEFAULT_MODEL,
            enabled=False,
        )
        db.session.add(cfg)
        db.session.commit()
    return cfg


def get_public_config() -> dict:
    """Configuración para el panel de admin (key solo enmascarada)."""
    cfg = get_config()
    plain = ''
    if cfg.api_key_enc:
        try:
            plain = decrypt_key(cfg.api_key_enc)
        except LLMError:
            plain = ''
    return cfg.to_public_dict(api_key_masked=mask_key(plain))


def save_config(base_url: str, model_name: str, api_key: str | None,
                enabled: bool, updated_by: int | None = None) -> dict:
    """Guarda la configuración. `api_key` None/vacío conserva la existente."""
    invalid = validate_provider_url(base_url)
    if invalid:
        raise LLMError(invalid)
    cfg = get_config()
    cfg.base_url = (base_url or '').strip().rstrip('/')
    cfg.model_name = (model_name or '').strip()
    cfg.enabled = bool(enabled)
    if api_key and api_key.strip():
        cfg.api_key_enc = encrypt_key(api_key.strip())
    cfg.updated_at = datetime.utcnow()
    cfg.updated_by = updated_by
    db.session.commit()
    return get_public_config()


def is_enabled() -> bool:
    try:
        cfg = get_config()
        return bool(cfg.enabled and cfg.base_url)
    except Exception:  # noqa: BLE001
        return False


def _require_ready() -> AILLMConfig:
    cfg = get_config()
    if not cfg.enabled:
        raise LLMError("El asistente IA está deshabilitado. Actívelo en el panel de administración.")
    if not cfg.base_url:
        raise LLMError("Falta la URL base del proveedor IA.")
    invalid = validate_provider_url(cfg.base_url)
    if invalid:
        raise LLMError(invalid)
    return cfg


# ── Llamada HTTP (compatible con OpenAI) ───────────────────────────────────

def chat_completion(messages, temperature=0.3, max_tokens=1600) -> dict:
    """POST /chat/completions. Retorna choices[0].message.content y usage."""
    cfg = _require_ready()
    api_key = decrypt_key(cfg.api_key_enc) if cfg.api_key_enc else ''

    payload = json.dumps({
        "model": cfg.model_name,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }).encode('utf-8')

    headers = {'Content-Type': 'application/json'}
    if api_key:
        headers['Authorization'] = f'Bearer {api_key}'

    req = urllib.request.Request(
        f"{cfg.base_url}/chat/completions",
        data=payload,
        method='POST',
        headers=headers,
    )

    try:
        with _OPENER.open(req, timeout=REQUEST_TIMEOUT) as resp:
            data = json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as exc:
        raise _http_error(exc, cfg)
    except urllib.error.URLError as exc:
        raise LLMError(f"No se pudo conectar con el proveedor IA: {exc.reason}")
    except TimeoutError:
        raise LLMError("El proveedor IA tardó demasiado en responder (timeout).")
    except json.JSONDecodeError:
        raise LLMError("El proveedor IA devolvió una respuesta no válida.")

    try:
        content = data['choices'][0]['message']['content']
    except (KeyError, IndexError, TypeError):
        raise LLMError("Respuesta inesperada del proveedor IA (sin contenido).")

    return {
        "content": content,
        "model": data.get('model', cfg.model_name),
        "usage": data.get('usage', {}),
    }


def _http_error(exc: urllib.error.HTTPError, cfg: AILLMConfig) -> LLMError:
    detail = ''
    try:
        body = json.loads(exc.read().decode('utf-8'))
        detail = (body.get('error') or {}).get('message', '') or json.dumps(body)[:300]
    except Exception:  # noqa: BLE001
        pass

    if exc.code in (401, 403):
        return LLMError("El proveedor rechazó la petición (401/403). Verifique la API key si el proveedor la requiere.")
    if exc.code == 404:
        return LLMError(f"No existe el endpoint o el modelo '{cfg.model_name}' en {cfg.base_url}.")
    if exc.code == 429:
        return LLMError("Límite de peticiones alcanzado en el proveedor IA (429). Intente en unos minutos.")
    if exc.code >= 500:
        return LLMError(f"El proveedor IA falló ({exc.code}). Intente más tarde.")
    return LLMError(f"Error del proveedor IA ({exc.code}): {detail or 'sin detalle'}")


def test_connection() -> dict:
    """Ping mínimo al proveedor para validar URL + modelo (y API key si se registró)."""
    started = datetime.utcnow()
    result = chat_completion(
        messages=[{"role": "user", "content": "Responde solo con: OK"}],
        temperature=0,
        max_tokens=10,
    )
    return {
        "ok": True,
        "model": result["model"],
        "latency_ms": int((datetime.utcnow() - started).total_seconds() * 1000),
        "usage": result.get("usage", {}),
    }


# ── Prompt de revisión de tesis ────────────────────────────────────────────

SYSTEM_PROMPT = (
    "Eres un asistente académico experto en la revisión de tesis de "
    "Maestría en Psicología (posgrado, contexto UNHEVAL, Bolivia). "
    "Revisas propuesta de tesis, borradores y documentos completos: "
    "estructura, coherencia metodológica, rigor, redacción y originalidad. "
    "Respondes SOLO con un objeto JSON válido, sin markdown, sin comentarios "
    "fuera del JSON, con estos campos exactos:\n"
    "{\n"
    '  "resumen": "párrafo con el análisis general",\n'
    '  "veredicto_sugerido": "APROBADO | OBSERVADO | RECHAZADO",\n'
    '  "calificacion_estimada": "0-20",\n'
    '  "fortalezas": ["..."],\n'
    '  "debilidades": ["..."],\n'
    '  "observaciones": ["..."],\n'
    '  "sugerencias": ["..."],\n'
    '  "estructura_comentario": "comentario sobre secciones y formato",\n'
    '  "metodologia_comentario": "comentario del diseño metodológico",\n'
    '  "riesgo_originalidad": "bajo | medio | alto (con justificación breve)",\n'
    '  "preguntas_para_los_autores": ["preguntas clave para la defensa"]\n'
    "}\n"
    "Usa español académico, sé concreto y basado en el texto entregado."
)


def _truncate(text: str, limit: int = MAX_PROMPT_CHARS) -> str:
    if len(text) <= limit:
        return text
    return text[:limit] + "\n\n[... documento truncado por longitud ...]"


def review_with_llm(title: str, metadata: str, document_text: str,
                    local_report: dict | None = None,
                    extra_instructions: str = '') -> dict:
    """Genera la revisión académica con el modelo externo.

    Retorna el objeto JSON del modelo (parseado) más metadatos.
    """
    parts = [
        f"TESIS A REVISAR: {title or 'Sin título'}",
        f"INFORMACIÓN DEL EXPEDIENTE: {metadata}",
        "",
        "ANÁLISIS PREVIO DEL SISTEMA (estructura y palabras clave detectadas):",
        json.dumps(local_report or {}, ensure_ascii=False, default=str)[:4000],
        "",
        "TEXTO DEL DOCUMENTO:",
        _truncate(document_text or ''),
    ]
    if extra_instructions:
        parts.insert(0, f"INSTRUCCIONES ADICIONALES DEL EVALUADOR: {extra_instructions[:500]}")

    result = chat_completion(
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": "\n".join(parts)},
        ],
        temperature=0.2,
        max_tokens=1800,
    )

    return {
        "review": _parse_json_content(result["content"]),
        "model": result.get("model"),
        "usage": result.get("usage", {}),
        "raw_text": None,
    }


def _parse_json_content(content: str) -> dict:
    """Extrae el JSON aunque venga envuelto en ```json ...``` o con texto alrededor."""
    text = (content or '').strip()
    if text.startswith('```'):
        text = text.strip('`')
        if text.lower().startswith('json'):
            text = text[4:]
        text = text.strip()
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start, end = text.find('{'), text.rfind('}')
    if start != -1 and end > start:
        try:
            parsed = json.loads(text[start:end + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    # Último recurso: el texto libre igual es útil para el evaluador.
    return {"resumen": text, "respuesta_no_estructurada": True}
