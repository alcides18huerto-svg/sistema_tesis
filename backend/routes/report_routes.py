from flask import Blueprint, jsonify
from backend.models.thesis import Thesis
from backend.models.student import Student
from backend.models.teacher import Teacher
from backend.models.evaluation import Evaluation
from backend.models.user import User
from backend.services.business_days_service import BusinessDaysService
from backend.utils.decorators import token_required, role_required
from backend.utils.constants import ROLE_ADMIN, ROLE_SECRETARIA
from sqlalchemy import func
from backend.extensions import db

report_bp = Blueprint('report_bp', __name__)


@report_bp.route('/overview', methods=['GET'])
@role_required(ROLE_ADMIN, ROLE_SECRETARIA)
def get_overview():
    total_theses = Thesis.query.count()
    by_status = db.session.query(Thesis.status, func.count(Thesis.id)).group_by(Thesis.status).all()

    total_students = Student.query.count()
    total_teachers = Teacher.query.count()

    overdue_evaluations = Evaluation.query.filter(
        Evaluation.due_date < func.now(),
        Evaluation.status.in_(["PENDIENTE", "EN_CURSO"])
    ).count()

    return jsonify({
        "total_theses": total_theses,
        "by_status": {s: c for s, c in by_status},
        "total_students": total_students,
        "total_teachers": total_teachers,
        "overdue_evaluations": overdue_evaluations
    }), 200


@report_bp.route('/traffic-light', methods=['GET'])
@role_required(ROLE_ADMIN, ROLE_SECRETARIA)
def get_traffic_light_report():
    # Solo expedientes con el plazo aún vigente: uno ya dictaminado (aprobado
    # o rechazado) no debe aparecer con "días restantes".
    theses = Thesis.query.filter(Thesis.status.in_(["EN_REVISION", "REGISTRADO"])).all()
    result = []
    for t in theses:
        traffic_light = None
        for jury in t.juries:
            evaluations = jury.evaluations or []
            eval_entry = evaluations[0] if evaluations else None
            if eval_entry and eval_entry.due_date:
                traffic_light = BusinessDaysService.get_traffic_light_status(eval_entry.due_date.date())
                break

        author_name = "N/A"
        if t.author and t.author.user:
            author_name = f"{t.author.user.first_name} {t.author.user.last_name}"

        result.append({
            "id": t.id,
            "title": t.title,
            "author": author_name,
            "status": t.status,
            "traffic_light": traffic_light
        })
    return jsonify(result), 200


@report_bp.route('/evaluations', methods=['GET'])
@role_required(ROLE_ADMIN, ROLE_SECRETARIA)
def get_evaluations_report():
    evaluations = Evaluation.query.all()
    summary = {
        "total": len(evaluations),
        "pendientes": sum(1 for e in evaluations if e.status == "PENDIENTE"),
        "en_curso": sum(1 for e in evaluations if e.status == "EN_CURSO"),
        "aprobados": sum(1 for e in evaluations if e.status == "APROBADO"),
        "observados": sum(1 for e in evaluations if e.status == "OBSERVADO"),
        "rechazados": sum(1 for e in evaluations if e.status == "RECHAZADO"),
    }
    return jsonify(summary), 200


@report_bp.route('/productivity', methods=['GET'])
@role_required(ROLE_ADMIN, ROLE_SECRETARIA)
def get_productivity_report():
    teachers = Teacher.query.all()
    result = []
    for t in teachers:
        user = User.query.get(t.user_id)
        juries_count = t.id  # Simplificado: contar jurados asignados
        from backend.models.jury import Jury
        juries_count = Jury.query.filter_by(teacher_id=t.id).count()
        result.append({
            "teacher_name": f"{user.first_name} {user.last_name}" if user else "N/A",
            "department": t.department,
            "juries_assigned": juries_count
        })
    return jsonify(result), 200


@report_bp.route('/thesis-by-student', methods=['GET'])
@token_required
def get_thesis_by_student():
    from flask_jwt_extended import get_jwt_identity
    user_id = int(get_jwt_identity())
    student = Student.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({"error": "Perfil de estudiante no encontrado"}), 404

    theses = Thesis.query.filter_by(student_id=student.id).all()
    result = []
    for t in theses:
        result.append({
            "id": t.id,
            "title": t.title,
            "status": t.status,
            "submission_date": t.submission_date.strftime("%Y-%m-%d") if t.submission_date else None,
            "approval_date": t.approval_date.strftime("%Y-%m-%d") if t.approval_date else None
        })
    return jsonify(result), 200

@report_bp.route('/audit-logs', methods=['GET'])
@role_required(ROLE_ADMIN)
def get_audit_logs():
    from backend.models.audit_log import AuditLog
    logs = AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(100).all()
    result = []
    for log in logs:
        user_email = "Sistema"
        if log.user_id:
            user = User.query.get(log.user_id)
            if user:
                user_email = user.email
        result.append({
            "id": log.id,
            "timestamp": log.timestamp.strftime("%d/%m/%Y %H:%M") if log.timestamp else "",
            "user": user_email,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "ip_address": log.ip_address
        })
    return jsonify(result), 200
