# Guía del código fuente

## 1. Identificación

Proyecto: Sistema Integral de Gestión de Tesis UNHEVAL, Posgrado de Psicología.

El archivo `02_CODIGO_FUENTE.zip` contiene una copia distribuible del código, no el historial Git ni una instalación con datos. La revisión y huella del ZIP se registran en `MANIFIESTO.json`. Si existen modificaciones locales al generarlo, el manifiesto lo advierte.

## 2. Organización

| Ruta | Responsabilidad |
|---|---|
| `backend/app.py` | Creación y arranque de Flask; registro de rutas y seguridad transversal |
| `backend/config.py` | Lectura de `.env` y configuración de conexión, JWT, SMTP y límites |
| `backend/extensions.py` | Extensiones compartidas de SQLAlchemy y Flask |
| `backend/models/` | Tablas, relaciones y persistencia |
| `backend/routes/` | Endpoints REST y controles de solicitud |
| `backend/services/` | Reglas académicas, documentos, evaluación, flujo y notificaciones |
| `backend/utils/` | Roles, acceso, constantes y validaciones |
| `backend/ai/` | Integraciones y análisis IA; se excluyen cachés de documentos |
| `backend/tests/` | Pruebas automatizadas |
| `frontend/index.php` | Ingreso al portal |
| `frontend/administrador/` | Administración |
| `frontend/secretaria/` | Expedientes, archivos y asignación de jurados |
| `frontend/tesista/` | Proyecto, Borrador y Sustentación |
| `frontend/jurado/` | Consulta y dictamen por etapa |
| `frontend/includes/` | Layout, sesión, configuración y controles compartidos |
| `frontend/proxy.php` | Comunicación PHP → API |
| `frontend/js/` | API, interfaz y componentes compartidos |
| `frontend/assets/` | Recursos estáticos y CSS |
| `database/` | Esquema y migraciones históricas; no equivalen por sí solos al instalador consolidado |
| `tools/` | Utilidades administrativas y generación de entregables |
| `ml/`, `java-oracle/` | Recursos auxiliares / integración no necesarios para el flujo principal |
| `.env.example` | Plantilla pública sin credenciales locales |
| `package.json`, `package-lock.json` | Compilación Tailwind |
| `pytest.ini` | Configuración de pruebas |

## 3. Flujo principal

1. PHP autentica el acceso al portal y consume la API.
2. Flask verifica JWT, rol y pertenencia al expediente.
3. Los servicios ejecutan las reglas de negocio.
4. SQLAlchemy persiste en PostgreSQL.
5. Los documentos se guardan físicamente y se vinculan a tesis y etapa.

Las tres etapas son `PROYECTO`, `BORRADOR` y `SUSTENTACION`. El dictamen se consulta por `eval_stage`; no debe heredarse de otra etapa.

La terna se compone de tres titulares y dos accesitarios identificados por `reserve_slot`. La activación formal registra motivo, fecha y sustitución. Las categorías docentes son informativas, no asignan cargos.

## 4. Comandos habituales

Desde la raíz, con dependencias instaladas:

```powershell
.\venv\Scripts\python.exe backend\app.py
.\venv\Scripts\python.exe -m pytest backend\tests -q
npm ci
npm run build:css
```

La instalación completa está en `01_MANUAL_INSTALACION_CONFIGURACION.md`.

## 5. Archivos excluidos de la distribución

- `.env` y otras configuraciones privadas de entorno.
- Logs, cachés IA, respuestas de análisis de tesis y documentos subidos.
- Carpetas `.git`, `venv`, `node_modules`, `__pycache__` y `.pytest_cache`.
- Respaldos SQL con datos, modelos serializados y archivos de base locales.
- La propia carpeta de entregables, para evitar incluir el ZIP dentro de sí mismo.

Se conservan plantillas públicas y `.env.example`. `frontend/assets/css/app.css` puede incluirse como recurso compilado aunque no esté versionado.

Los archivos históricos del repositorio, incluido el seed de demostración, se conservan como código de referencia; **no usar su cuenta de contraseña conocida como instalación de producción**. El procedimiento de esta entrega utiliza el asistente de administrador con contraseña elegida.

## 6. Mantenimiento

No modificar directamente una base en uso con el instalador nuevo. Preparar una migración revisada, ejecutarla primero sobre una copia y mantener respaldo.

Actualizar las pruebas cuando cambien las reglas, reconstruir CSS cuando cambie Tailwind y regenerar el diccionario y script si cambian modelos. No modificar secretos o datos de usuarios para “arreglar” una prueba.

La distribución conserva los avisos originales. No añade ni presume una licencia de código abierto: el README del proyecto indica uso académico interno UNHEVAL.
