"""
Bloqueo escalonado de cuentas por intentos fallidos de login.

Política:
    3 fallos  -> bloqueo de 30 segundos
    4.º fallo  -> 1 minuto
    5.º fallo  -> 5 minutos
    6.º fallo  -> 10 minutos
    7.º fallo  -> 30 minutos
    8.º fallo  -> 1 hora
    9.º en adelante -> bloqueo de 24 horas (sin desactivar la cuenta)

El contador de fallos se reinicia en cuanto el usuario acierta la contraseña.
La cuenta nunca se desactiva automáticamente: un atacante que conozca un correo
podía dejarla permanentemente fuera de servicio hasta que un admin la reactive.
"""
from datetime import datetime, timedelta

# Intentos permitidos antes del primer bloqueo
FAILURE_THRESHOLD = 3

# Duración (segundos) de cada bloqueo sucesivo, indexada por intento fallido
LOCKOUT_SCHEDULE = (30, 60, 300, 600, 1800, 3600)  # 30s, 1m, 5m, 10m, 30m, 1h

# A partir de este número de fallos se aplica el bloqueo máximo (24 h)
SUSPEND_AFTER = FAILURE_THRESHOLD + len(LOCKOUT_SCHEDULE)  # 9
MAX_LOCK_SECONDS = 24 * 3600


def lock_seconds_for(failed_attempts):
    """Segundos de bloqueo que corresponden al número de intentos fallidos."""
    index = failed_attempts - FAILURE_THRESHOLD
    if index < 0 or index >= len(LOCKOUT_SCHEDULE):
        return None
    return LOCKOUT_SCHEDULE[index]


def is_locked(user, now=None):
    """True si la cuenta tiene un bloqueo vigente."""
    if not user or not user.locked_until:
        return False
    now = now or datetime.utcnow()
    return user.locked_until > now


def retry_after_seconds(user, now=None):
    """Segundos restantes de bloqueo (0 si no hay bloqueo vigente)."""
    if not is_locked(user, now):
        return 0
    now = now or datetime.utcnow()
    return max(1, int((user.locked_until - now).total_seconds()))


def register_failure(user, now=None):
    """
    Registra un intento fallido y decide el desenlace.

    Devuelve un dict con:
        status:       'failed' | 'locked'
        retry_after:  segundos de bloqueo (solo cuando status == 'locked')
    """
    now = now or datetime.utcnow()
    user.failed_attempts = (user.failed_attempts or 0) + 1

    if user.failed_attempts >= SUSPEND_AFTER:
        user.locked_until = now + timedelta(seconds=MAX_LOCK_SECONDS)
        return {"status": "locked", "retry_after": MAX_LOCK_SECONDS}

    seconds = lock_seconds_for(user.failed_attempts)
    if seconds:
        user.locked_until = now + timedelta(seconds=seconds)
        return {"status": "locked", "retry_after": seconds}

    return {"status": "failed"}


def register_success(user):
    """Un login correcto limpia el contador y el bloqueo."""
    user.failed_attempts = 0
    user.locked_until = None


def unlock(user):
    """Desbloqueo manual (o reactivación) por parte del administrador."""
    user.failed_attempts = 0
    user.locked_until = None
    user.suspended_at = None
    user.is_active = True


def describe(seconds):
    """Texto legible de una duración en segundos (para mensajes de login)."""
    seconds = int(seconds or 0)
    if seconds < 60:
        return f"{seconds} segundo{'s' if seconds != 1 else ''}"
    if seconds < 3600:
        minutes = seconds // 60
        return f"{minutes} minuto{'s' if minutes != 1 else ''}"
    hours = seconds // 3600
    return f"{hours} hora{'s' if hours != 1 else ''}"
