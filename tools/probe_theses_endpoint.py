"""Smoke test de GET /api/theses/ contra la base PostgreSQL real.

Uso:  .\\venv\\Scripts\\python.exe tools\\probe_theses_endpoint.py
Emite un token por cada rol existente y reporta el código HTTP y, si falla,
el error devuelto.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import backend.models  # noqa: F401
from flask_jwt_extended import create_access_token

from backend.app import create_app
from backend.models.role import Role
from backend.models.user import User

app = create_app()

with app.app_context():
    app.config['PROPAGATE_EXCEPTIONS'] = True  # queremos traza si falla
    usuarios = {}
    for role in Role.query.order_by(Role.id).all():
        user = User.query.filter_by(role_id=role.id, is_active=True).first()
        if user:
            with app.test_request_context():
                usuarios[role.name] = create_access_token(
                    identity=str(user.id),
                    additional_claims={'role': role.name},
                )

    with app.test_client() as client:
        for role_name, token in usuarios.items():
            resp = client.get('/api/theses/', headers={'Authorization': f'Bearer {token}'})
            extra = ''
            if resp.status_code == 200:
                data = resp.get_json()
                extra = f' -> {len(data)} expediente(s)'
            else:
                extra = f' -> {resp.get_json()}'
            print(f'{role_name:<14} GET /api/theses/  {resp.status_code}{extra}')

    # Endpoints tocados por el cierre de la Fase 1
    with app.test_client() as client:
        for role_name, token in usuarios.items():
            for url in ('/api/users/', '/api/users/students', '/api/users/teachers'):
                resp = client.get(url, headers={'Authorization': f'Bearer {token}'})
                print(f'{role_name:<14} GET {url:<24} {resp.status_code}')
            print()
