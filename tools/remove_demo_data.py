"""Elimina exclusivamente las cuentas y expedientes identificados como demo.

Reconoce las cuentas ``demo.*@example.test`` y, por compatibilidad, las cinco
cuentas del antiguo ``seed_5_tesistas.py`` únicamente si conservan su código y
contraseña demo.

Uso:
    python tools/remove_demo_data.py            # vista previa
    python tools/remove_demo_data.py --execute  # confirma la eliminación
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app import create_app
from backend.extensions import db
from werkzeug.security import check_password_hash


DEMO_IDENTITIES = {
    "tesista1@unheval.edu.pe": "20260001",
    "tesista2@unheval.edu.pe": "20260002",
    "tesista3@unheval.edu.pe": "20260003",
    "tesista4@unheval.edu.pe": "20260004",
    "tesista5@unheval.edu.pe": "20260005",
}


def scalar_list(sql, params):
    return [row[0] for row in db.session.execute(db.text(sql), params)]


def delete(sql, params):
    return db.session.execute(db.text(sql), params).rowcount


def main(execute=False):
    app = create_app()
    with app.app_context():
        emails = list(DEMO_IDENTITIES)
        codes = list(DEMO_IDENTITIES.values())
        users = db.session.execute(db.text("""
            SELECT u.id, u.email, u.password_hash, s.id AS student_id,
                   s.student_code, te.id AS teacher_id
              FROM users u
              LEFT JOIN students s ON s.user_id = u.id
              LEFT JOIN teachers te ON te.user_id = u.id
             WHERE lower(u.email) LIKE 'demo.%@example.test'
                OR u.email = ANY(:emails)
             ORDER BY u.email
        """), {"emails": emails}).mappings().all()

        # Los correos example.test están reservados para pruebas. Las cuentas
        # antiguas requieren además que código y contraseña sigan coincidiendo.
        users = [
            row for row in users
            if (
                row["email"].lower().startswith("demo.")
                and row["email"].lower().endswith("@example.test")
            ) or (
                DEMO_IDENTITIES.get(row["email"]) == row["student_code"]
                and check_password_hash(row["password_hash"], "demo12345")
            )
        ]
        if not users:
            print("No se encontraron cuentas demo.")
            return

        user_ids = [row["id"] for row in users]
        student_ids = [row["student_id"] for row in users if row["student_id"]]
        teacher_ids = [row["teacher_id"] for row in users if row["teacher_id"]]
        lookup = {"student_ids": student_ids or [-1]}
        theses = db.session.execute(db.text("""
            SELECT id, title FROM theses
             WHERE student_id = ANY(:student_ids)
                OR title LIKE '[DEMO]%'
             ORDER BY id
        """), lookup).mappings().all()

        print(f"Cuentas demo encontradas: {len(users)}")
        for row in users:
            print(f"  - {row['email']}")
        print(f"Expedientes demo encontrados: {len(theses)}")
        for row in theses:
            print(f"  - tesis {row['id']}: {row['title']}")
        if not execute:
            print("\nVista previa solamente. Use --execute para eliminarlos.")
            return

        thesis_ids = [row["id"] for row in theses]
        params = {
            "user_ids": user_ids,
            "student_ids": student_ids or [-1],
            "teacher_ids": teacher_ids or [-1],
            "thesis_ids": thesis_ids or [-1],
        }

        file_paths = scalar_list(
            "SELECT file_path FROM documents "
            "WHERE thesis_id = ANY(:thesis_ids) AND file_path IS NOT NULL",
            params,
        )

        try:
            # Dependencias de jurados asignados a tesis demo o de docentes demo.
            delete("""
                DELETE FROM observations WHERE evaluation_id IN (
                    SELECT e.id FROM evaluations e JOIN juries j ON j.id=e.jury_id
                     WHERE j.thesis_id = ANY(:thesis_ids)
                        OR j.teacher_id = ANY(:teacher_ids)
                )
            """, params)
            delete("""
                DELETE FROM evaluations WHERE jury_id IN (
                    SELECT id FROM juries WHERE thesis_id = ANY(:thesis_ids)
                                             OR teacher_id = ANY(:teacher_ids)
                )
            """, params)
            delete(
                "DELETE FROM juries WHERE thesis_id = ANY(:thesis_ids) "
                "OR teacher_id = ANY(:teacher_ids)",
                params,
            )

            # Flujo, documentos y demás información propia de los expedientes.
            for statement in (
                "DELETE FROM stage_observations WHERE thesis_stage_id IN "
                "(SELECT id FROM thesis_stages WHERE thesis_id = ANY(:thesis_ids))",
                "DELETE FROM stage_events WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM documents WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM thesis_stages WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM stage_steps WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM thesis_meetings WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM thesis_members WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM ai_predictions WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM dictamenes WHERE thesis_id = ANY(:thesis_ids)",
                "DELETE FROM messages WHERE thesis_id = ANY(:thesis_ids)",
            ):
                delete(statement, params)

            # Referencias que una cuenta demo pudiera tener fuera de su tesis.
            delete("DELETE FROM thesis_members WHERE student_id = ANY(:student_ids)", params)
            delete("DELETE FROM notifications WHERE user_id = ANY(:user_ids)", params)
            delete(
                "DELETE FROM messages WHERE sender_id = ANY(:user_ids) "
                "OR recipient_id = ANY(:user_ids)",
                params,
            )
            delete(
                "UPDATE audit_logs SET user_id=NULL WHERE user_id = ANY(:user_ids)",
                params,
            )
            delete(
                "UPDATE stage_steps SET completed_by_user_id=NULL "
                "WHERE completed_by_user_id = ANY(:user_ids)",
                params,
            )
            delete(
                "UPDATE thesis_stages SET validated_by_user_id=NULL "
                "WHERE validated_by_user_id = ANY(:user_ids)",
                params,
            )
            delete(
                "UPDATE stage_events SET actor_user_id=NULL "
                "WHERE actor_user_id = ANY(:user_ids)",
                params,
            )
            delete(
                "UPDATE theses SET advisor_teacher_id=NULL, advisor_name=NULL "
                "WHERE advisor_teacher_id = ANY(:teacher_ids) "
                "AND id <> ALL(:thesis_ids)",
                params,
            )

            delete("DELETE FROM theses WHERE id = ANY(:thesis_ids)", params)
            delete("DELETE FROM students WHERE id = ANY(:student_ids)", params)
            delete("DELETE FROM teachers WHERE id = ANY(:teacher_ids)", params)
            delete("DELETE FROM users WHERE id = ANY(:user_ids)", params)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise

        uploads = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "backend", "uploads", "documents")
        )
        removed_files = 0
        for relative_path in file_paths:
            candidate = os.path.abspath(os.path.join(uploads, relative_path))
            if os.path.commonpath([uploads, candidate]) == uploads and os.path.isfile(candidate):
                os.remove(candidate)
                removed_files += 1
        cache_dir = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "backend", "ai", "data", "cache")
        )
        for thesis_id in thesis_ids:
            candidate = os.path.join(cache_dir, f"thesis_{thesis_id}.json")
            if os.path.isfile(candidate):
                os.remove(candidate)
                removed_files += 1

        print(
            f"Eliminados: {len(thesis_ids)} expedientes, "
            f"{len(student_ids)} estudiantes, {len(teacher_ids)} docentes, "
            f"{len(user_ids)} usuarios "
            f"y {removed_files} archivos."
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--execute", action="store_true", help="confirma la eliminación")
    args = parser.parse_args()
    main(execute=args.execute)
