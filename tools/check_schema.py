"""Comprueba el esquema real de PostgreSQL contra lo que esperan los modelos.

Uso:  .\\venv\\Scripts\\python.exe tools\\check_schema.py
Informa columnas faltantes por tabla y, al final, si el endpoint /api/theses/
puede fallar por falta de una migración.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import backend.models  # noqa: F401  (registra los modelos)
from sqlalchemy import inspect

from backend.app import create_app
from backend.extensions import db

app = create_app()
with app.app_context():
    insp = inspect(db.engine)
    tablas = sorted(insp.get_table_names())
    print(f"Motor: {db.engine.url.drivername}  ·  Tablas: {len(tablas)}")

    faltantes_global = {}
    for modelo_tabla, modelo in db.Model.metadata.tables.items():
        if modelo_tabla not in tablas:
            print(f"  [TABLA FALTANTE] {modelo_tabla}")
            continue
        reales = {c['name'] for c in insp.get_columns(modelo_tabla)}
        esperadas = {c.name for c in modelo.columns}
        faltan = sorted(esperadas - reales)
        if faltan:
            faltantes_global[modelo_tabla] = faltan
            print(f"  [COLUMNAS FALTANTES] {modelo_tabla}: {', '.join(faltan)}")

    print()
    if faltantes_global:
        print("RESULTADO: esquema DESACTUALIZADO. Ejecuta las migraciones de database/migrations/.")
        if 'theses' in faltantes_global and 'advisor_teacher_id' in faltantes_global['theses']:
            print("  -> Causa del 500 en GET /api/theses/: falta advisor_teacher_id.")
            print("  -> psql -U postgres -d tesis_unheval_db -f database/migrations/2026_add_thesis_advisor_fk.sql")
    else:
        print("RESULTADO: esquema sincronizado con los modelos.")
