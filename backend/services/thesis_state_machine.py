"""Máquina de estados finitos del expediente de tesis (UNHEVAL).

Única fuente de verdad para las transiciones de `Thesis.status`. Ningún
servicio o ruta debe asignar `thesis.status = ...` directamente: todas las
transiciones pasan por :meth:`ThesisStateMachine.transition`, que valida el
cambio, marca las fechas de cierre y levanta una excepción si el salto no
está autorizado.

Grafo:

    REGISTRADO  -> EN_REVISION, RECHAZADO
    EN_REVISION -> OBSERVADO, APROBADO, RECHAZADO
    OBSERVADO   -> EN_REVISION, APROBADO, RECHAZADO
    APROBADO    -> SUSTENTADO
    RECHAZADO   -> (terminal)
    SUSTENTADO  -> (terminal)
"""
from datetime import datetime

from backend.extensions import db
from backend.utils.constants import (
    THESIS_STATUS_APROBADO,
    THESIS_STATUS_EN_REVISION,
    THESIS_STATUS_OBSERVADO,
    THESIS_STATUS_RECHAZADO,
    THESIS_STATUS_REGISTRADO,
    THESIS_STATUS_SUSTENTADO,
)

# Estados que ya no admiten ninguna salida.
TERMINAL_STATUSES = frozenset({THESIS_STATUS_RECHAZADO, THESIS_STATUS_SUSTENTADO})

# Estados que admiten cambios (ternas, dictámenes, observaciones).
OPEN_STATUSES = frozenset({
    THESIS_STATUS_REGISTRADO,
    THESIS_STATUS_EN_REVISION,
    THESIS_STATUS_OBSERVADO,
})

# Matriz de transiciones permitidas.
ALLOWED_TRANSITIONS = {
    THESIS_STATUS_REGISTRADO: frozenset({
        THESIS_STATUS_EN_REVISION,
        THESIS_STATUS_RECHAZADO,
    }),
    THESIS_STATUS_EN_REVISION: frozenset({
        THESIS_STATUS_OBSERVADO,
        THESIS_STATUS_APROBADO,
        THESIS_STATUS_RECHAZADO,
    }),
    THESIS_STATUS_OBSERVADO: frozenset({
        THESIS_STATUS_EN_REVISION,
        THESIS_STATUS_APROBADO,
        THESIS_STATUS_RECHAZADO,
    }),
    THESIS_STATUS_APROBADO: frozenset({THESIS_STATUS_SUSTENTADO}),
    THESIS_STATUS_RECHAZADO: frozenset(),
    THESIS_STATUS_SUSTENTADO: frozenset(),
}

ALL_STATUSES = frozenset(ALLOWED_TRANSITIONS)


class ThesisStateError(Exception):
    """Transición de estado no autorizada o estado desconocido."""

    def __init__(self, message, current=None, target=None):
        super().__init__(message)
        self.message = message
        self.current = current
        self.target = target


class ThesisStateMachine:
    @staticmethod
    def normalize(status) -> str:
        """Normaliza un estado recibido (``None`` -> REGISTRADO)."""
        clean = (status or THESIS_STATUS_REGISTRADO).strip().upper()
        return clean

    @classmethod
    def current_status(cls, thesis) -> str:
        return cls.normalize(getattr(thesis, 'status', None))

    @classmethod
    def is_valid_target(cls, target) -> bool:
        return cls.normalize(target) in ALL_STATUSES

    @classmethod
    def is_terminal(cls, thesis) -> bool:
        return cls.current_status(thesis) in TERMINAL_STATUSES

    @classmethod
    def is_open(cls, thesis) -> bool:
        return cls.current_status(thesis) in OPEN_STATUSES

    @classmethod
    def allowed_targets(cls, thesis) -> frozenset:
        return ALLOWED_TRANSITIONS.get(cls.current_status(thesis), frozenset())

    @classmethod
    def can_transition(cls, thesis, target) -> bool:
        """True si ``thesis`` puede pasar a ``target`` sin lanzar excepción."""
        if thesis is None:
            return False
        target = cls.normalize(target)
        if target not in ALL_STATUSES:
            return False
        return target in ALLOWED_TRANSITIONS.get(cls.current_status(thesis), frozenset())

    @classmethod
    def transition(cls, thesis, target, *, commit: bool = False,
                   now: datetime = None):
        """Aplica la transición ``thesis -> target`` validando la matriz.

        Raises:
            ThesisStateError: estado destino desconocido o salto no permitido.

        Nota: no hace commit por defecto, para que el llamador pueda agrupar
        la transición con el resto de cambios de la misma operación.
        """
        if thesis is None:
            raise ThesisStateError("Expediente no encontrado.")

        target = cls.normalize(target)
        if target not in ALL_STATUSES:
            raise ThesisStateError(
                f"Estado destino desconocido: '{target}'.",
                current=cls.current_status(thesis), target=target,
            )

        current = cls.current_status(thesis)
        if current not in ALLOWED_TRANSITIONS:
            raise ThesisStateError(
                f"El expediente está en un estado inválido: '{current}'.",
                current=current, target=target,
            )

        if target not in ALLOWED_TRANSITIONS[current]:
            permitidas = ", ".join(sorted(ALLOWED_TRANSITIONS[current])) or "ninguna (estado terminal)"
            raise ThesisStateError(
                f"Transición no permitida: {current} -> {target}. "
                f"Desde {current} solo se admite: {permitidas}.",
                current=current, target=target,
            )

        moment = now or datetime.utcnow()
        thesis.status = target

        # Fechas de cierre coherentes con el estado.
        if target == THESIS_STATUS_APROBADO and not getattr(thesis, 'approval_date', None):
            thesis.approval_date = moment
        elif target == THESIS_STATUS_RECHAZADO:
            thesis.approval_date = thesis.approval_date or moment

        if commit:
            db.session.commit()
        return thesis
