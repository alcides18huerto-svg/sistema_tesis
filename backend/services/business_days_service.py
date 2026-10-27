from datetime import date, datetime, timedelta
from typing import List
from backend.models.holiday import Holiday
from backend.utils.constants import WORKING_DAYS_DEADLINE, WARNING_DAYS_URGENT, WARNING_DAYS_ALERT

class BusinessDaysService:
    """
    Motor normativo de cálculo de plazos de días hábiles UNHEVAL (15 días hábiles).
    Excluye fines de semana (sábados y domingos) y feriados institucionales/nacionales.
    """

    @staticmethod
    def get_holidays_set() -> set:
        holidays = Holiday.query.all()
        return {h.date for h in holidays}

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
    def get_traffic_light_status(cls, due_date: date, from_date: date = None) -> dict:
        """
        Retorna el estado de semáforo para el control normativo:
        - VERDE: > 5 días hábiles
        - AMARILLO: <= 5 y > 2 días hábiles (Alerta)
        - ROJO: <= 2 días hábiles (Crítico/Urgente)
        - VENCIDO: 0 días hábiles
        """
        remaining = cls.count_remaining_business_days(due_date, from_date)
        if remaining == 0:
            return {"color": "VENCIDO", "badge": "🔴 Vencido", "remaining_days": 0}
        elif remaining <= WARNING_DAYS_URGENT:
            return {"color": "ROJO", "badge": "🔴 Crítico (<= 2 días)", "remaining_days": remaining}
        elif remaining <= WARNING_DAYS_ALERT:
            return {"color": "AMARILLO", "badge": "🟡 Alerta (<= 5 días)", "remaining_days": remaining}
        else:
            return {"color": "VERDE", "badge": "🟢 En Plazo", "remaining_days": remaining}
