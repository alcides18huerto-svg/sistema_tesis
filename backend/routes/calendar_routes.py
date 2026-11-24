from datetime import datetime

from flask import Blueprint, jsonify, request
from backend.models.holiday import Holiday
from backend.services.business_days_service import BusinessDaysService
from backend.utils.decorators import role_required, token_required
from backend.extensions import db

calendar_bp = Blueprint('calendar_bp', __name__)

@calendar_bp.route('/holidays', methods=['GET'])
@token_required
def get_holidays():
    holidays = Holiday.query.order_by(Holiday.date.asc()).all()
    return jsonify([h.to_dict() for h in holidays]), 200


@calendar_bp.route('/config', methods=['GET'])
@token_required
def get_calendar_config():
    """Indicadores del calendario: plazo base (días hábiles) y cantidad de feriados registrados."""
    holidays = Holiday.query.order_by(Holiday.date.asc()).all()
    return jsonify({
        'business_days_deadline': BusinessDaysService.get_business_days_deadline(),
        'holidays_count': len(holidays),
        'allowed_scopes': list(BusinessDaysService.ALLOWED_SCOPES),
        'last_updated': holidays[-1].date.isoformat() if holidays else None,
    }), 200


@calendar_bp.route('/holidays', methods=['POST'])
@role_required('ADMINISTRADOR')
def create_holiday():
    data = request.get_json() or {}
    date_value = data.get('date')
    description = (data.get('description') or '').strip()
    scope = (data.get('scope') or 'NACIONAL').strip().upper()

    if not date_value or not description:
        return jsonify({'error': 'La fecha y la descripción son obligatorias.'}), 400
    if scope not in BusinessDaysService.ALLOWED_SCOPES:
        return jsonify({
            'error': "scope debe ser NACIONAL, REGIONAL_HUANUCO o INSTITUCIONAL."
        }), 400

    try:
        holiday_date = datetime.strptime(date_value, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'La fecha debe tener el formato YYYY-MM-DD.'}), 400

    if Holiday.query.filter_by(date=holiday_date).first():
        return jsonify({'error': 'Ya existe un feriado para esa fecha.'}), 409

    holiday = Holiday(date=holiday_date, description=description, scope=scope)
    db.session.add(holiday)
    db.session.commit()
    return jsonify(holiday.to_dict()), 201


@calendar_bp.route('/holidays/<int:holiday_id>', methods=['DELETE'])
@role_required('ADMINISTRADOR')
def delete_holiday(holiday_id):
    holiday = Holiday.query.get_or_404(holiday_id)
    db.session.delete(holiday)
    db.session.commit()
    return jsonify({'message': 'Feriado eliminado exitosamente.'}), 200


# =========================================================================
# CÁLCULO DE DÍAS HÁBILES (nuevos endpoints; no sustituyen a /holidays)
# =========================================================================

def _parse_date(value, field):
    try:
        return datetime.strptime(value, '%Y-%m-%d').date()
    except (TypeError, ValueError):
        raise ValueError(f"El parámetro '{field}' debe tener formato YYYY-MM-DD")


def _scopes_from_args():
    raw = (request.args.get('scope') or '').strip().upper()
    if not raw:
        return None
    scopes = tuple(s.strip() for s in raw.split(',') if s.strip())
    invalid = [s for s in scopes if s not in BusinessDaysService.ALLOWED_SCOPES]
    if invalid:
        raise ValueError("scope inválido: " + ', '.join(invalid))
    return scopes


@calendar_bp.route('/business-days/elapsed', methods=['GET'])
@token_required
def business_days_elapsed():
    """Días hábiles transcurridos entre `start` y `end` (end = hoy por defecto)."""
    try:
        start = _parse_date(request.args.get('start'), 'start')
        end = _parse_date(request.args.get('end'), 'end') if request.args.get('end') else None
        scopes = _scopes_from_args()
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400
    return jsonify({
        'start_date': start.isoformat(),
        'end_date': (end or datetime.utcnow().date()).isoformat(),
        'elapsed_business_days': BusinessDaysService.count_elapsed_business_days(start, end, scopes),
    }), 200


@calendar_bp.route('/business-days/remaining', methods=['GET'])
@token_required
def business_days_remaining():
    """Días hábiles restantes hasta `due` (0 si ya venció)."""
    try:
        due = _parse_date(request.args.get('due'), 'due')
        from_date = _parse_date(request.args.get('from'), 'from') if request.args.get('from') else None
        scopes = _scopes_from_args()
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400
    status = BusinessDaysService.business_day_status(due, from_date, scopes)
    return jsonify({
        'due_date': status['due_date'],
        'from_date': status['from_date'],
        'remaining_business_days': status['remaining_days'],
        'is_overdue': status['is_overdue'],
    }), 200


@calendar_bp.route('/business-days/status', methods=['GET'])
@token_required
def business_days_status():
    """Semáforo: EN_PLAZO / POR_VENCER (<= 5 días) / VENCIDO."""
    try:
        due = _parse_date(request.args.get('due'), 'due')
        from_date = _parse_date(request.args.get('from'), 'from') if request.args.get('from') else None
        scopes = _scopes_from_args()
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400
    return jsonify(BusinessDaysService.business_day_status(due, from_date, scopes)), 200


@calendar_bp.route('/business-days', methods=['GET'])
@token_required
def business_days_summary():
    """Cálculo completo: transcurridos, restantes, semáforo y fecha de vencimiento."""
    try:
        start = _parse_date(request.args.get('start'), 'start')
        due = _parse_date(request.args.get('due'), 'due')
        from_date = _parse_date(request.args.get('from'), 'from') if request.args.get('from') else None
        scopes = _scopes_from_args()
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400
    status = BusinessDaysService.business_day_status(due, from_date, scopes)
    return jsonify({
        'start_date': start.isoformat(),
        **status,
        'elapsed_business_days': BusinessDaysService.count_elapsed_business_days(
            start, status['from_date'], scopes),
        'business_days_deadline': BusinessDaysService.get_business_days_deadline(),
        'calculated_due_date': BusinessDaysService.calculate_due_date(
            start, BusinessDaysService.get_business_days_deadline()).isoformat(),
    }), 200
