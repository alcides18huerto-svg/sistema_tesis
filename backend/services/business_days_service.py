from datetime import date, datetime, timedelta
from typing import List
from backend.models.holiday import Holiday
from backend.utils.constants import WORKING_DAYS_DEADLINE, WARNING_DAYS_URGENT, WARNING_DAYS_ALERT

class BusinessDaysService:
    """
    Motor normativo de cálculo de plazos de días hábiles UNHEVAL (15 días hábiles).
    Excluye fines de semana (sábados y domingos) y feriados institucionales/nacionales.
    """

    # Alcances de feriados contemplados por la norma UNHEVAL.
    ALLOWED_SCOPES = ('NACIONAL', 'REGIONAL_HUANUCO', 'INSTITUCIONAL')

    @staticmethod
    def get_business_days_deadline() -> int:
        """Plazo normativo único: 15 días hábiles."""
        return WORKING_DAYS_DEADLINE

    @staticmethod
    def get_holidays_set(scopes=None) -> set:
        """Feriados configurables. `scopes` filtra por alcance; None = todos."""
        query = Holiday.query
        if scopes:
            if isinstance(scopes, str):
                scopes = (scopes,)
            query = query.filter(Holiday.scope.in_(scopes))
        return {h.date for h in query.all()}

    @classmethod
    def is_business_day(cls, current_date: date, holidays_set: set) -> bool:
        # 5 = Sábado, 6 = Domingo
        if current_date.weekday() >= 5:
            return False
        if current_date in holidays_set:
            return False
        return True

    @classmethod
    def calculate_due_date(cls, start_date: date, business_days: int = WORKING_DAYS_DEADLINE) -> date:
        """
        Calcula la fecha de vencimiento sumando N días hábiles a partir de la fecha de inicio.
        """
        holidays_set = cls.get_holidays_set()
        current = start_date
        added_days = 0

        while added_days < business_days:
            current += timedelta(days=1)
            if cls.is_business_day(current, holidays_set):
                added_days += 1

        return current

    @classmethod
    def count_remaining_business_days(cls, due_date: date, from_date: date = None) -> int:
        """
        Calcula los días hábiles restantes hasta la fecha de vencimiento.
        """
        if from_date is None:
            from_date = date.today()

        if from_date >= due_date:
            return 0

        holidays_set = cls.get_holidays_set()
        current = from_date
        remaining = 0

        while current < due_date:
            current += timedelta(days=1)
            if cls.is_business_day(current, holidays_set):
                remaining += 1

        return remaining

    @classmethod
    def count_elapsed_business_days(cls, start_date: date, end_date: date = None,
                                    scopes=None) -> int:
        """Días hábiles transcurridos entre start_date y end_date (inclusive)."""
        start_date = start_date.date() if isinstance(start_date, datetime) else start_date
        end_date = end_date or date.today()
        end_date = end_date.date() if isinstance(end_date, datetime) else end_date
        if end_date < start_date:
            return 0
        holidays_set = cls.get_holidays_set(scopes)
        current, elapsed = start_date, 0
        while current <= end_date:
            if cls.is_business_day(current, holidays_set):
                elapsed += 1
            current += timedelta(days=1)
        return elapsed

    @classmethod
    def business_day_status(cls, due_date: date, from_date: date = None,
                            scopes=None) -> dict:
        """Semáforo normativo con estados canónicos y compatibilidad con la UI.

        - EN_PLAZO   -> más de 5 días hábiles
        - POR_VENCER -> 5 días hábiles o menos (incluye "vence hoy")
        - VENCIDO    -> la fecha límite ya pasó (días hábiles de retraso)
        """
        due_date = due_date.date() if isinstance(due_date, datetime) else due_date
        from_date = from_date or date.today()
        from_date = from_date.date() if isinstance(from_date, datetime) else from_date
        holidays_set = cls.get_holidays_set(scopes)

        is_overdue = from_date > due_date
        remaining = 0
        overdue_days = 0
        if is_overdue:
            cursor = due_date + timedelta(days=1)
            while cursor <= from_date:
                if cls.is_business_day(cursor, holidays_set):
                    overdue_days += 1
                cursor += timedelta(days=1)
        else:
            # El día de inicio no se cuenta: quedan los días hábiles
            # posteriores hasta la fecha límite (inclusive).
            cursor = from_date + timedelta(days=1)
            while cursor <= due_date:
                if cls.is_business_day(cursor, holidays_set):
                    remaining += 1
                cursor += timedelta(days=1)

        if is_overdue:
            state, color, badge = 'VENCIDO', 'VENCIDO', '🔴 Vencido'
        elif remaining <= WARNING_DAYS_URGENT:
            state, color = 'POR_VENCER', 'ROJO'
            badge = f'🔴 Crítico (≤ {WARNING_DAYS_URGENT} días)'
        elif remaining <= WARNING_DAYS_ALERT:
            state, color = 'POR_VENCER', 'AMARILLO'
            badge = f'🟡 Por vencer (≤ {WARNING_DAYS_ALERT} días)'
        else:
            state, color, badge = 'EN_PLAZO', 'VERDE', '🟢 En plazo'

        return {
            "state": state,
            "color": color,
            "badge": badge,
            "remaining_days": remaining,
            "overdue_days": overdue_days,
            "is_overdue": is_overdue,
            "due_date": due_date.isoformat(),
            "from_date": from_date.isoformat(),
            "business_days_deadline": WORKING_DAYS_DEADLINE,
        }

    @classmethod
    def deadline_status(cls, due_datetime: datetime, now: datetime = None) -> dict:
        """Respeta el mismo instante UTC persistido que bloquea un dictamen.

        Cero días hábiles no implica vencimiento: puede vencer hoy, quedar
        horas disponibles o no haber días hábiles entre dos fechas.
        """
        now = now or datetime.utcnow()
        info = cls.business_day_status(due_datetime.date(), now.date())
        overdue = now > due_datetime
        if overdue:
            info.update(state="VENCIDO", color="VENCIDO", badge="🔴 Vencido")
        info.update({
            "is_overdue": overdue,
            "is_due_today": not overdue and due_datetime.date() == now.date(),
            "due_datetime": due_datetime.strftime("%Y-%m-%d %H:%M"),
            "plazo_dias_habiles": cls.get_business_days_deadline(),
        })
        return info

    @classmethod
    def get_traffic_light_status(cls, due_date: date, from_date: date = None) -> dict:
        """Alias de retrocompatibilidad: conserva color/badge/remaining_days."""
        return cls.business_day_status(due_date, from_date)
