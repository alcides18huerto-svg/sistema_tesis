# Sistema de Gestión de Tesis — UNHEVAL

**Gestión, seguimiento, revisión y evaluación de tesis de Posgrado de la Facultad de Psicología de la Universidad Nacional Hermilio Valdizán.**

[Instalación](entregables/01_MANUAL_INSTALACION_CONFIGURACION.md) · [Documentación](docs/README.md) · [Entregables](entregables/README.md) · [Contribuir](CONTRIBUTING.md)

## Qué incluye

- Gestión de usuarios y permisos para Administración, Secretaría, Jurado y Tesista.
- Registro de expedientes y seguimiento de proyecto, borrador y sustentación.
- Asignación de jurados, observaciones, dictámenes y documentos.
- Agenda, plazos de días hábiles, feriados y notificaciones.
- Reportes, auditoría y herramientas de apoyo con inteligencia artificial.

## Tecnologías y arquitectura

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Portal web | PHP 8, JavaScript y Tailwind CSS | Interfaz y sesión del usuario |
| API | Python y Flask | Autorización, reglas de negocio y servicios |
| Persistencia | PostgreSQL y SQLAlchemy | Registros del sistema |
| IA | scikit-learn, Pandas, NumPy y NLP | Análisis de documentos y apoyo a la revisión |
| Servidor local | Apache / XAMPP | Publicación del portal PHP |

```text
Navegador → Apache / PHP → API Flask → PostgreSQL
                               └── Documentos en backend/uploads/
```

La sesión del portal se gestiona en PHP; la API aplica permisos mediante JWT. Los documentos físicos se respaldan por separado de la base de datos.

## Estructura del repositorio

```text
SISTEMA-TESIS-UNHEVAL/
├── backend/                 # API Flask
│   ├── app.py               # Creación y arranque de la aplicación
│   ├── models/              # Modelos SQLAlchemy
│   ├── routes/              # Endpoints por módulo
│   ├── services/            # Reglas de negocio y flujos
│   ├── utils/               # Validaciones, permisos y utilidades
│   ├── ai/                  # Análisis e inteligencia artificial
│   ├── tests/               # Pruebas automatizadas Python
│   └── uploads/             # Archivos locales y plantilla de informe
├── frontend/                # Portal PHP, organizado por roles
│   ├── administrador/
│   ├── secretaria/
│   ├── jurado/
│   ├── tesista/
│   ├── posgrado/
│   ├── dashboard/, tesis/, reportes/
│   ├── includes/            # Componentes PHP compartidos
│   ├── js/                  # Cliente API, servicios y utilidades
│   └── assets/              # Estilos, imágenes, fuentes y plantillas
├── database/                # SQL y migraciones históricas
├── docs/                    # Índice documental y organización técnica
├── entregables/             # Manuales, diccionario, SQL consolidado y ZIP
├── tools/                   # Administración, generación y pruebas auxiliares
├── ml/                      # Espacio para datasets, notebooks y modelos
├── java-oracle/             # Código complementario Java / Oracle
├── .env.example             # Plantilla de configuración, sin secretos reales
├── package.json             # Comandos principales de compilación CSS
├── pytest.ini               # Configuración de pruebas Python
└── README.md
```

Consulta [la guía de organización](docs/ESTRUCTURA.md) para conocer qué se versiona y qué carpetas son complementarias.

## Instalación local

Entorno de referencia: Windows, XAMPP con PHP 8, Python 3.12, PostgreSQL 18 y Node.js 20 o superior. Son versiones de referencia, no una certificación de todas las combinaciones.

```powershell
Set-Location C:\xampp\htdocs
git clone https://github.com/alcides18huerto-svg/sistema_tesis.git SISTEMA-TESIS-UNHEVAL
Set-Location SISTEMA-TESIS-UNHEVAL

py -3.12 -m venv venv
.\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item .env.example .env

npm ci
npm run build:css
```

Antes de iniciar:

1. Configura `.env` con credenciales locales y claves aleatorias distintas para `SECRET_KEY` y `JWT_SECRET_KEY`.
2. Crea una **base PostgreSQL nueva** y aplica `entregables/04_BASE_DATOS_POSTGRESQL.sql`, siguiendo el manual.
3. Crea el primer administrador con `.\venv\Scripts\python.exe tools\crear_administrador_inicial.py`.
4. Inicia Apache y ejecuta `.\venv\Scripts\python.exe backend\app.py`.
5. Abre `http://localhost/SISTEMA-TESIS-UNHEVAL/frontend/index.php`.

**[Seguir el manual completo de instalación →](entregables/01_MANUAL_INSTALACION_CONFIGURACION.md)**

> No ejecutes el instalador sobre una base existente ni apliques todas las migraciones históricas indiscriminadamente. `database/seed.sql` es histórico y no debe usarse para crear cuentas en una instalación nueva.

> PHP no carga automáticamente el `.env` de Python. Si cambias el host o puerto de Flask, configura también `BACKEND_BASE_URL` en el entorno de Apache, como explica el manual.

## Comandos de desarrollo

Desde la raíz del repositorio:

| Comando | Uso |
|---|---|
| `npm ci` | Instalar dependencias CSS del archivo de bloqueo |
| `npm run build:css` | Compilar `frontend/assets/css/app.css` |
| `npm run watch:css` | Recompilar CSS durante el desarrollo |
| `.\venv\Scripts\python.exe backend\app.py` | Iniciar la API |
| `.\venv\Scripts\python.exe -m pytest` | Ejecutar pruebas del backend |
| `node --test tools/tests/*.test.cjs` | Ejecutar pruebas auxiliares Node |

Las pruebas de navegador y sus requisitos se describen en [tools/tests/README.md](tools/tests/README.md). No ejecutes scripts de siembra o eliminación sobre datos reales sin revisar su alcance.

## Documentación y entregables

| Recurso | Enlace |
|---|---|
| Índice de documentación | [docs/README.md](docs/README.md) |
| Instalación y configuración | [Manual técnico](entregables/01_MANUAL_INSTALACION_CONFIGURACION.md) |
| Guía del código fuente | [Guía técnica](entregables/02_GUIA_CODIGO_FUENTE.md) |
| Diccionario de datos | [Tablas y campos](entregables/03_DICCIONARIO_DATOS.md) |
| Manual de usuario | [Documento Word](Manual_Usuario_Sistema_Tesis_UNHEVAL.docx) |
| Paquete de entrega | [Contenido y regeneración](entregables/README.md) |

Los ZIP y el manifiesto corresponden a una entrega concreta; no se actualizan automáticamente con cada commit. Para consultar el código más reciente, usa la rama `main`.

## Seguridad y datos locales

- No publiques `.env`, contraseñas, tokens, documentos de tesistas ni respaldos con datos personales.
- Los entornos virtuales, dependencias, logs y cachés generados quedan fuera de Git.
- La plantilla `backend/uploads/templates/informe_jurado.docx` sí forma parte del código.
- Antes de producción, revisa configuración, acceso a archivos, permisos y respaldos conforme al manual.

## Uso

Proyecto de uso académico interno — UNHEVAL. Esta indicación no constituye una licencia de software libre.
