# SISTEMA-TESIS-UNHEVAL

Sistema Integral de Gestión, Revisión y Evaluación de Tesis de la Universidad Nacional Hermilio Valdizán (UNHEVAL) — Facultad de Psicología, Posgrado.

## 🏗️ Arquitectura

| Capa | Tecnología | Descripción |
|------|-----------|-------------|
| **Backend** | Python 3 + Flask | API REST con JWT, SQLAlchemy, Flask-Migrate, Flask-Limiter, Flask-CORS |
| **Frontend** | PHP 8 + Tailwind CSS | Portal servido por Apache/XAMPP, consume la API vía `proxy.php` |
| **Base de datos** | PostgreSQL | Esquema en `database/schema.sql` |
| **IA / ML** | scikit-learn, Pandas, NumPy | Predicción de aprobación, NLP (keywords, similitud), extracción de texto |

## 📂 Estructura del proyecto

```
SISTEMA-TESIS-UNHEVAL/
├── backend/              # API Flask (Python)
│   ├── app.py            # Factoría de aplicación
│   ├── config.py         # Configuración (.env, CORS, JWT, SMTP)
│   ├── extensions.py     # Extensiones Flask
│   ├── routes/           # 13 blueprints (auth, thesis, jury, evaluation, ai, reports, stages, etc.)
│   ├── models/           # Modelos SQLAlchemy (User, Role, Thesis, Jury, Evaluation, Observation, etc.)
│   ├── services/         # Lógica de negocio (auth, evaluation, business_days, teacher, document, etc.)
│   ├── utils/            # Utilidades (decoradores, acceso, validación, seguridad, constantes)
│   ├── ai/               # Módulo IA/ML (sklearn, nlp, pandas, tensorflow, pytorch, cv, viz)
│   ├── database/         # schema.sql + init.js
│   ├── uploads/          # Almacenamiento de documentos (no se versiona)
│   └── tests/            # Pruebas
├── frontend/             # Portal PHP (XAMPP/Apache)
│   ├── administrador/, tesista/, jurado/, secretaria/, tesis/, ia/, reportes/, dashboard/
│   ├── js/               # Cliente API (api.js, auth.js, validators, etc.)
│   ├── assets/           # CSS, fuentes, iconos, imágenes, vendor
│   ├── includes/         # header, footer, navbar, sidebar
│   ├── login_process.php, logout.php, recuperar.php, proxy.php, api_token.php
│   └── index.php
├── database/             # schema.sql, seed.sql, migrations, apply_posgrado_schema.py
├── ml/                   # datasets, notebooks, trained_models
├── java-oracle/          # Integración Oracle (legacy / futura)
├── tools/                # Scripts de utilidad (check_schema, probe, seed)
├── .env.example          # Plantilla de variables de entorno
├── .gitignore
├── package.json          # Tailwind CSS (build/watch)
└── README.md
```

## 🚀 Instalación y despliegue

### 1. Backend (Flask)

```bash
# Clonar el repositorio
git clone <repositorio>
cd SISTEMA-TESIS-UNHEVAL

# Crear entorno virtual
python -m venv venv
venv\Scripts\activate      # Windows
source venv/bin/activate   # Linux/Mac

# Instalar dependencias
pip install -r backend/requirements.txt

# Copiar variables de entorno
cp .env.example .env
# Editar .env con tus propios valores (SECRET_KEY, JWT_SECRET_KEY, DB_PASSWORD, etc.)

# Inicializar la base de datos (PostgreSQL)
# Crear la BD tesis_unheval_db y aplicar el esquema:
psql -U postgres -d tesis_unheval_db -f database/schema.sql

# Ejecutar el backend
flask --app backend/app.py run
# o
python backend/app.py
```

El backend escucha en `http://0.0.0.0:5000` por defecto.

### 2. Frontend (PHP / XAMPP)

1. Instalar XAMPP y colocar el proyecto en `htdocs\SISTEMA-TESIS-UNHEVAL\frontend`.
2. Asegurar que el backend Flask esté corriendo en el puerto 5000.
3. Acceder a `http://localhost/SISTEMA-TESIS-UNHEVAL/frontend/index.php`.
4. El `proxy.php` reenvía las peticiones a Flask evitando CORS y exposición del puerto 5000.
5. (Opcional) Para desplegar el backend en otro host/puerto, define `BACKEND_BASE_URL` en `.env` (por defecto `http://127.0.0.1:5000`). El proxy PHP y los scripts JS usan `frontend/includes/app_config.php` y `frontend/js/config.js`.

### 3. CSS (Tailwind)

```bash
cd frontend
npm install
npm run build:css      # Compila app.css
npm run watch:css      # Observa cambios en desarrollo
```

## 🔐 Roles de usuario

| Rol | Acceso principal |
|-----|-----------------|
| `ADMINISTRADOR` | Usuarios, roles, auditoría, modelos IA, reportes, feriados |
| `SECRETARIA` | Expedientes, asignación de jurados, estudiantes, docentes, reportes |
| `JURADO` | Listado de tesis asignadas, evaluaciones, observaciones, bitácora de reuniones |
| `TESISTA` | Registro de tesis, seguimiento, historial, documentos, reuniones |

## 🔑 Seguridad

- **JWT** solo en cabecera `Authorization: Bearer` (nunca en query string ni cookies).
- **Bloqueo escalonado** por intentos fallidos de login (30s → 1h → suspensión por admin).
- **Rate-limit** en login, recuperación y restablecimiento de contraseña.
- **Control de acceso (anti-IDOR)** por ID real, nunca por nombres de texto.
- **Validación de contenido** de archivos subidos (firma PDF/DOC/DOCX, no solo extensión).
- **Hash SHA-256** de integridad de documentos.
- **Headers de seguridad** (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`).
- **CSRF token** en formularios PHP de login.

> ⚠️ **Importante:** Nunca subas el archivo `.env` real al repositorio. Contiene secretos de firma de JWT y contraseñas de base de datos. Usa `.env.example` como plantilla.

## 📊 Módulo IA

- `/api/ai/stats` — Estadísticas descriptivas del dataset de tesis.
- `/api/ai/predict` — Probabilidad de aprobación (Random Forest).
- `/api/ai/nlp/keywords` — Extracción de palabras clave (español).
- `/api/ai/nlp/similarity` — Similitud Jaccard entre dos textos.
- `/api/ai/review/<id>` — Revisión completa: estructura, keywords, similitud, predicción.
- `/api/ai/train` — Reentrenamiento del modelo (solo ADMINISTRADOR).
- `/api/ai/structures` — Gestión del corpus de documentos de estructura.

## 📚 Documentación adicional

- `procedimientos_de_gesti_n_de_tesis_psicolog_a_posgrado.md` — Manual de procedimientos de Posgrado Psicología (6 etapas).
- `database/schema.sql` — Esquema completo de la base de datos.

## 🧪 Herramientas (tools/)

- `check_schema.py` — Verificación de esquema de BD.
- `probe_theses_endpoint.py` — Sonda de endpoint de tesis.
- `seed_5_tesistas.py` — Siembra de 5 tesistas de prueba.

## 📄 Licencia

Uso académico interno — UNHEVAL.
