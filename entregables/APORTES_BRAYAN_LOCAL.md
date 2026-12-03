# Aportes del compañero disponibles localmente

Autor Git: `brayansilvabasilio`. Se identificaron 11 commits no merge ya integrados en HEAD y 54 rutas modificadas por ese autor.

No se consultó ni se descargó información de GitHub.

## Contenido

- `parches/`: cambios originales de cada commit.
- `ultimo_aporte_historico/`: última versión que dejó ese autor por archivo, aunque después haya sido renombrado o eliminado.
- `actual_integrado/`: versión actual de los archivos todavía presentes en HEAD, incluyendo las correcciones locales posteriores. No todo su contenido es atribuible al compañero.
- `MANIFIESTO.json`: revisión, rutas, modificaciones locales y huellas SHA-256.

**No copiar las versiones históricas encima del proyecto ni ejecutar sus SQL automáticamente.** No es un instalador completo ni un paquete certificado para producción. Los archivos eliminados o renombrados se conservan solo como evidencia histórica.

## Commits integrados

| Commit | Asunto |
|---|---|
| `5450fc8` | fix(jurado): select thesis when opening detail and evaluation from menu |
| `209fc29` | fix(proxy): use portable log path for backend integration |
| `e619945` | fix(auth): prevent recursive frontend URL resolution |
| `88e44e9` | jurado: restaurar menu de navegacion de la version local |
| `0f18d80` | jurado: reemplazar carpeta con la version local verificada |
| `e9fafd3` | jurado: restaurar jurado.js desde la version local |
| `25f6238` | Actualiza estilos de UI y ajustes de backend/frontend |
| `e2aebde` | jurado: plantilla Word descargable y correccion de la subida del informe firmado |
| `6887d77` | WIP: cambios locales antes de integrar remoto |
| `fd14aef` | cambios que realice de jurados hasta el momento |
| `e5db967` | frontend/jurado: renombrar docentes a jurados, quitar carta de aceptacion y unificar tablas/paneles |

## Inventario de archivos

| Ruta | Último aporte | Versión actual adjunta | Modificación local |
|---|---|---|---|
| `backend/models/evaluation.py` | `6887d77` | Sí | No |
| `backend/models/jury.py` | `6887d77` | Sí | No |
| `backend/models/observation.py` | `6887d77` | Sí | No |
| `backend/models/thesis.py` | `6887d77` | Sí | No |
| `backend/routes/ai_routes.py` | `fd14aef` | Sí | No |
| `backend/routes/auth_routes.py` | `25f6238` | Sí | No |
| `backend/routes/document_routes.py` | `e2aebde` | Sí | No |
| `backend/routes/evaluation_routes.py` | `e2aebde` | Sí | Sí |
| `backend/routes/jury_routes.py` | `6887d77` | Sí | No |
| `backend/routes/thesis_routes.py` | `25f6238` | Sí | Sí |
| `backend/routes/user_routes.py` | `6887d77` | Sí | No |
| `backend/services/auth_service.py` | `25f6238` | Sí | No |
| `backend/services/document_service.py` | `e2aebde` | Sí | No |
| `backend/services/evaluation_service.py` | `6887d77` | Sí | Sí |
| `backend/services/thesis_service.py` | `6887d77` | Sí | No |
| `backend/tests/test_jury_report_template.py` | `e2aebde` | Sí | No |
| `backend/tests/test_phase1_fixes.py` | `6887d77` | Sí | Sí |
| `backend/tests/test_security.py` | `6887d77` | Sí | No |
| `backend/tests/test_student_requests.py` | `6887d77` | Sí | No |
| `backend/uploads/templates/informe_jurado.docx` | `e2aebde` | Sí | No |
| `backend/utils/access_control.py` | `25f6238` | Sí | No |
| `backend/utils/constants.py` | `25f6238` | Sí | No |
| `backend/utils/decorators.py` | `25f6238` | Sí | No |
| `database/migrations/2026_three_stage_evaluations.sql` | `6887d77` | Sí | No |
| `frontend/administrador/jurados.php` | `6887d77` | No; ruta histórica | No |
| `frontend/assets/css/tailwind.css` | `25f6238` | Sí | No |
| `frontend/estudiante/estudiante.js` | `6887d77` | No; ruta histórica | No |
| `frontend/estudiante/etapa1-proyecto.php` | `6887d77` | No; ruta histórica | No |
| `frontend/estudiante/etapa3-sustentacion.js` | `6887d77` | No; ruta histórica | No |
| `frontend/estudiante/expediente.php` | `6887d77` | No; ruta histórica | No |
| `frontend/includes/header.php` | `25f6238` | Sí | No |
| `frontend/includes/jury-selector.php` | `5450fc8` | Sí | No |
| `frontend/includes/navbar.php` | `25f6238` | Sí | No |
| `frontend/includes/sidebar.php` | `88e44e9` | Sí | No |
| `frontend/index.php` | `25f6238` | Sí | No |
| `frontend/js/auth.js` | `e619945` | Sí | No |
| `frontend/js/stage-flow.js` | `25f6238` | Sí | No |
| `frontend/jurado/dashboard.php` | `0f18d80` | No; ruta histórica | No |
| `frontend/jurado/detalle.php` | `5450fc8` | Sí | No |
| `frontend/jurado/evaluacion.php` | `5450fc8` | Sí | Sí |
| `frontend/jurado/flujo-etapas.php` | `0f18d80` | Sí | No |
| `frontend/jurado/jurado.js` | `e9fafd3` | Sí | Sí |
| `frontend/jurado/listado.php` | `0f18d80` | Sí | No |
| `frontend/login_process.php` | `25f6238` | Sí | No |
| `frontend/package-lock.json` | `6887d77` | Sí | No |
| `frontend/proxy.php` | `209fc29` | Sí | No |
| `frontend/recuperar.php` | `25f6238` | Sí | No |
| `frontend/secretaria/asignacion-jurado.php` | `6887d77` | Sí | No |
| `frontend/secretaria/expedientes.php` | `6887d77` | Sí | No |
| `frontend/secretaria/secretaria.js` | `6887d77` | Sí | Sí |
| `frontend/secretaria/ver-expediente.php` | `6887d77` | Sí | No |
| `package-lock.json` | `6887d77` | Sí | No |
| `package.json` | `6887d77` | Sí | No |
| `tailwind.config.js` | `6887d77` | Sí | No |
