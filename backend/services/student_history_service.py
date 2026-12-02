"""Historial consolidado del estudiante: solicitudes, revisiones y observaciones.

Fuentes (todas ya existentes en la base de datos):

* ``Thesis``      -> cada solicitud enviada por el estudiante.
* ``Document``    -> PDF adjunto y documentos oficiales de cada solicitud.
* ``Jury``        -> terna designada (categoría y rol de cada jurado).
* ``Evaluation``  -> revisión de cada jurado (estado, fechas, dictamen).
* ``Observation``  -> observaciones emitidas por los jurados.
* ``AuditLog``    -> hitos trazables (registro, asignación, dictamen).

El servicio no modifica datos: solo lee y arma la vista de historial.
"""
from datetime import datetime

from backend.models.audit_log import AuditLog
from backend.models.evaluation import Evaluation
from backend.models.jury import Jury
from backend.models.student import Student
from backend.models.thesis import Thesis
from backend.models.user import User
from backend.services.business_days_service import BusinessDaysService
from backend.services.teacher_service import TeacherService

CLOSED_STATUSES = ("APROBADO", "RECHAZADO")

# Estados de revisión que cuentan como "ya revisado".
REVIEWED_STATUSES = ("APROBADO", "OBSERVADO", "RECHAZADO")

# Etapa en lenguaje del estudiante para cada estado del expediente.
STAGE_LABELS = {
    "REGISTRADO": "Enviada a Secretaría",
    "EN_REVISION": "En revisión por el jurado",
    "OBSERVADO": "Con observaciones",
    "APROBADO": "Aprobada",
    "RECHAZADO": "Rechazada",
}

THESIS_PDF_TYPES = (
    "PDF_TESIS", "WORD_TESIS",
    "PROYECTO", "PROYECTO_CORREGIDO",
    "BORRADOR", "BORRADOR_CORREGIDO",
    "TESIS_FINAL",
)

DOCUMENT_LABELS = {
    "PDF_TESIS": "Documento de tesis (PDF)",
    "WORD_TESIS": "Documento de tesis (Word)",
    "CARTA_APROBACION": "Carta de aceptación del proyecto",
    "BOLETA_PAGO": "Boleta de pago",
    "FUT": "Formulario Único de Trámite (FUT)",
    "INFORME_SIMILITUD": "Informe de Similitud",
    "FICHA_INSCRIPCION": "Ficha de Inscripción",
    "CERTIFICADO": "Certificado",
}


def _fmt(value):
    return value.strftime("%Y-%m-%d %H:%M") if value else None


def _teacher_name(jury) -> str:
    teacher = getattr(jury, "teacher", None)
    user = getattr(teacher, "user", None) if teacher else None
    if user:
        return f"{user.first_name} {user.last_name}".strip()
    if teacher:
        return teacher.teacher_code
    return "Jurado no disponible"


def _teacher_category(jury) -> str:
    teacher = getattr(jury, "teacher", None)
    return TeacherService.category_of(teacher) if teacher else "AUXILIAR"


class StudentHistoryService:
    @staticmethod
    def get_student(user_id):
        return Student.query.filter_by(user_id=user_id).first()

    @staticmethod
    def _reviews(thesis):
        """Una entrada por cada jurado con su revisión y sus observaciones."""
        reviews = []
        for jury in thesis.juries:
            evaluation = jury.evaluations[0] if jury.evaluations else None
            observations = []
            if evaluation:
                observations = [
                    {
                        "id": o.id,
                        "description": o.description,
                        "page_number": o.page_number,
                        "status": o.status,
                        "created_at": _fmt(o.created_at),
                    }
                    for o in sorted(
                        evaluation.observations,
                        key=lambda o: o.created_at or datetime.min,
                    )
                ]

            days_remaining = None
            traffic_light = None
            if evaluation and evaluation.due_date:
                if (thesis.status or "").upper() in CLOSED_STATUSES:
                    days_remaining = 0
                else:
                    days_remaining = BusinessDaysService.count_remaining_business_days(
                        evaluation.due_date.date()
                    )
                    traffic_light = BusinessDaysService.get_traffic_light_status(
                        evaluation.due_date.date()
                    )

            reviews.append({
                "jury_id": jury.id,
                "teacher_name": _teacher_name(jury),
                "category": _teacher_category(jury),
                "role": jury.role,
                "effective_role": jury.effective_role,
                "reserve_slot": getattr(jury, "reserve_slot", None),
                "assignment_status": jury.status,
                "assigned_date": _fmt(jury.assigned_date),
                "evaluation_id": evaluation.id if evaluation else None,
                "status": (
                    evaluation.status if evaluation
                    else "EN_RESERVA"
                    if (jury.status or "").upper() == "EN_RESERVA"
                    else "SIN_EVALUACION"
                ),
                "start_date": _fmt(evaluation.start_date) if evaluation else None,
                "due_date": _fmt(evaluation.due_date) if evaluation else None,
                "completed_date": _fmt(evaluation.completed_date) if evaluation else None,
                "days_remaining": days_remaining,
                "traffic_light": traffic_light,
                "observations": observations,
            })

        # Orden: titulares y luego accesitarios según su posición de reserva.
        role_order = {
            "PRESIDENTE": 0, "SECRETARIO": 1, "VOCAL": 2, "ACCESITARIO": 3,
            "AUXILIAR": 4, "AUDITOR": 5, "ASESOR": 6,
        }
        reviews.sort(key=lambda review: (
            role_order.get((review["role"] or "").upper(), 9),
            review.get("reserve_slot") or 9,
            review["teacher_name"],
        ))
        return reviews

    @staticmethod
    def _members(thesis) -> list:
        """Tesistas del expediente: principal (posición 1) + coprotagonista (2)."""
        members = []
        if thesis.author and thesis.author.user:
            u = thesis.author.user
            members.append({
                "position": 1,
                "student_code": thesis.author.student_code,
                "name": f"{u.first_name} {u.last_name}".strip(),
                "email": u.email,
                "faculty": thesis.author.faculty,
                "school": thesis.author.school,
            })
        for m in (thesis.extra_members or []):
            s = m.student
            if s and s.user:
                members.append({
                    "position": 2,
                    "student_code": s.student_code,
                    "name": f"{s.user.first_name} {s.user.last_name}".strip(),
                    "email": s.user.email,
                    "faculty": s.faculty,
                    "school": s.school,
                })
        return members

    @staticmethod
    def _submission(thesis, reviews, has_thesis_file):
        """Resumen de lo que envió el estudiante y en qué punto está el expediente."""
        status = (thesis.status or "REGISTRADO").upper()

        if status == "REGISTRADO":
            next_step = (
                "Secretaría Académica está validando tu solicitud. Cuando la apruebe, "
                "designará al docente asesor y a los jurados evaluadores."
            )
        elif status == "EN_REVISION":
            pending = sum(1 for r in reviews if r["status"] not in REVIEWED_STATUSES)
            next_step = (
                f"Los jurados están evaluando tu tesis ({pending} revisión(es) pendiente(s))."
                if pending else "Los jurados ya emitieron su dictamen."
            )
        elif status == "OBSERVADO":
            next_step = "Revisa las observaciones de los jurados en el detalle de esta solicitud."
        elif status == "APROBADO":
            next_step = "Tu tesis fue aprobada por la terna evaluadora."
        elif status == "RECHAZADO":
            next_step = "Tu tesis fue rechazada por la terna evaluadora."
        else:
            next_step = "Consulta el detalle para conocer el avance de tu expediente."

        return {
            "sent_to": "Secretaría Académica",
            "stage": STAGE_LABELS.get(status, status.replace("_", " " ).title()),
            "next_step": next_step,
            "has_thesis_file": bool(has_thesis_file),
        }

    @staticmethod
    def _timeline(thesis, reviews, observations_total):
        """Línea de tiempo de hitos reales (solo se marcan los completados)."""
        events = []

        if thesis.submission_date:
            events.append({
                "date": _fmt(thesis.submission_date),
                "type": "SOLICITUD",
                "title": "Solicitud registrada",
                "detail": f"Expediente {thesis.expediente_code or 'sin código'}",
            })

        pdf = next((d for d in thesis.documents if d.type in THESIS_PDF_TYPES), None)
        if pdf and pdf.uploaded_at:
            events.append({
                "date": _fmt(pdf.uploaded_at),
                "type": "DOCUMENTO",
                "title": "PDF de la tesis adjuntado",
                "detail": pdf.name,
            })

        if thesis.juries:
            assigned = min(
                (j.assigned_date for j in thesis.juries if j.assigned_date),
                default=None,
            )
            events.append({
                "date": _fmt(assigned),
                "type": "TERNA",
                "title": "Terna evaluadora designada",
                "detail": f"{len(thesis.juries)} jurados asignados",
            })

        for review in reviews:
            if review["completed_date"]:
                events.append({
                    "date": review["completed_date"],
                    "type": "DICTAMEN",
                    "title": f"Dictamen de {review['teacher_name']} ({review['role']})",
                    "detail": review["status"],
                })

        if observations_total:
            events.append({
                "date": None,
                "type": "OBSERVACIONES",
                "title": f"{observations_total} observación(es) de los jurados",
                "detail": "Revise el detalle en cada revisión",
            })

        if thesis.status == "APROBADO" and thesis.approval_date:
            events.append({
                "date": _fmt(thesis.approval_date),
                "type": "CIERRE",
                "title": "Tesis aprobada",
                "detail": "Dictamen final favorable",
            })

        # Auditoría del expediente (registro, asignación, dictámenes).
        logs = AuditLog.query.filter(
            AuditLog.entity_type == "THESIS", AuditLog.entity_id == thesis.id
        ).order_by(AuditLog.timestamp.asc()).limit(50).all()
        for log in logs:
            events.append({
                "date": _fmt(log.timestamp),
                "type": "AUDITORIA",
                "title": log.action,
                "detail": None,
            })

        # Los hitos con fecha se ordenan cronológicamente; los informativos al final.
        dated = [e for e in events if e["date"]]
        undated = [e for e in events if not e["date"]]
        dated.sort(key=lambda e: e["date"])
        return dated + undated

    @staticmethod
    def serialize_thesis(thesis):
        reviews = StudentHistoryService._reviews(thesis)
        observations = [o for r in reviews for o in r["observations"]]

        approved = sum(1 for r in reviews if r["status"] == "APROBADO")
        rejected = sum(1 for r in reviews if r["status"] == "RECHAZADO")
        observed = sum(1 for r in reviews if r["status"] == "OBSERVADO")
        pending = sum(
            1 for r in reviews if r["status"] in ("PENDIENTE", "EN_CURSO", "SIN_EVALUACION")
        )

        traffic_light = None
        days_remaining = None
        if (thesis.status or "").upper() not in CLOSED_STATUSES:
            for review in reviews:
                if review["traffic_light"]:
                    traffic_light = review["traffic_light"]
                    days_remaining = review["traffic_light"]["remaining_days"]
                    break

        documents = [
            {
                "id": d.id,
                "name": d.name,
                "type": d.type,
                "type_label": DOCUMENT_LABELS.get(d.type, d.type or "Documento"),
                "extension": (d.file_path or "").rsplit(".", 1)[-1].lower() if "." in (d.file_path or "") else "",
                "uploaded_at": _fmt(d.uploaded_at),
            }
            for d in sorted(
                thesis.documents,
                key=lambda d: d.uploaded_at or datetime.min,
            )
        ]

        has_submitted_file = any(d["type"] in THESIS_PDF_TYPES for d in documents)

        return {
            "id": thesis.id,
            "title": thesis.title,
            "status": thesis.status,
            "expediente_code": thesis.expediente_code,
            "letter_number": thesis.letter_number,
            "advisor_name": thesis.advisor_name,
            "members": StudentHistoryService._members(thesis),
            "modality": "GRUPAL" if (thesis.extra_members or []) else "INDIVIDUAL",
            "fut": thesis.fut_to_dict(),
            "submission": StudentHistoryService._submission(
                thesis, reviews, has_submitted_file
            ),
            "submission_date": _fmt(thesis.submission_date),
            "approval_date": _fmt(thesis.approval_date),
            "traffic_light": traffic_light,
            "days_remaining": days_remaining,
            "documents": documents,
            "reviews": reviews,
            "observations": observations,
            "summary": {
                "total_juries": len(reviews),
                "approved": approved,
                "observed": observed,
                "rejected": rejected,
                "pending": pending,
                "observations": len(observations),
                "active_observations": sum(
                    1 for o in observations if (o["status"] or "").upper() == "ACTIVA"
                ),
                "progress_pct": (
                    100 if thesis.status == "APROBADO"
                    else round(((approved + rejected) / len(reviews)) * 100) if reviews else 0
                ),
            },
            "timeline": StudentHistoryService._timeline(
                thesis, reviews, len(observations)
            ),
        }

    @staticmethod
    def get_history_for_student(user_id):
        """Historial completo del estudiante autenticado (todas sus solicitudes)."""
        student = StudentHistoryService.get_student(user_id)
        if not student:
            return None
        theses = (
            Thesis.query.filter_by(student_id=student.id)
            .order_by(Thesis.submission_date.desc())
            .all()
        )
        user = User.query.get(user_id)
        return {
            "student": {
                "id": student.id,
                "student_code": student.student_code,
                "faculty": student.faculty,
                "school": student.school,
                "name": f"{user.first_name} {user.last_name}".strip() if user else None,
                "email": user.email if user else None,
            },
            "total": len(theses),
            "current": StudentHistoryService.serialize_thesis(theses[0]) if theses else None,
            "theses": [StudentHistoryService.serialize_thesis(t) for t in theses],
        }

    @staticmethod
    def can_view(user, role, student_id: int) -> bool:
        """El estudiante ve solo lo suyo; Secretaría/Admin ven cualquier historial."""
        from backend.utils.access_control import user_is_staff

        if user_is_staff(role):
            return True
        student = StudentHistoryService.get_student(user.id) if user else None
        return bool(student and student.id == student_id)
