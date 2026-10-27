from datetime import datetime

from flask import Blueprint, jsonify, request
from backend.models.holiday import Holiday
from backend.services.business_days_service import BusinessDaysService
from backend.utils.decorators import role_required
from backend.extensions import db

calendar_bp = Blueprint('calendar_bp', __name__)

@calendar_bp.route('/holidays', methods=['GET'])
def get_holidays():
    holidays = Holiday.query.order_by(Holiday.date.asc()).all()
    return jsonify([{
        "id": h.id,
        "date": h.date.strftime("%Y-%m-%d"),
        "description": h.description
    } for h in holidays]), 200


@calendar_bp.route('/holidays', methods=['POST'])
@role_required('ADMINISTRADOR')
def create_holiday():
    data = request.get_json() or {}
    date_value = data.get('date')
    description = (data.get('description') or '').strip()

    if not date_value or not description:
        return jsonify({'error': 'La fecha y la descripción son obligatorias.'}), 400

    try:
        holiday_date = datetime.strptime(date_value, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'La fecha debe tener el formato YYYY-MM-DD.'}), 400

    if Holiday.query.filter_by(date=holiday_date).first():
        return jsonify({'error': 'Ya existe un feriado para esa fecha.'}), 409

    holiday = Holiday(date=holiday_date, description=description)
    db.session.add(holiday)
    db.session.commit()
    return jsonify({
        'id': holiday.id,
        'date': holiday.date.strftime('%Y-%m-%d'),
        'description': holiday.description
    }), 201


@calendar_bp.route('/holidays/<int:holiday_id>', methods=['DELETE'])
@role_required('ADMINISTRADOR')
def delete_holiday(holiday_id):
    holiday = Holiday.query.get_or_404(holiday_id)
    db.session.delete(holiday)
    db.session.commit()
    return jsonify({'message': 'Feriado eliminado exitosamente.'}), 200
