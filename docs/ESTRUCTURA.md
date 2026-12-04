# Organización del repositorio

## Criterio general

El proyecto mantiene un único repositorio para el portal, la API y sus herramientas. No se cambian rutas de ejecución para ordenar la documentación.

| Ruta | Contenido y criterio |
|---|---|
| `backend/routes/` | Endpoints HTTP, validación de solicitudes y permisos |
| `backend/services/` | Reglas del negocio, plazos y transiciones del expediente |
| `backend/models/` | Modelos de persistencia |
| `backend/utils/` | Funciones compartidas de seguridad y validación |
| `backend/ai/` | Análisis de documentos y módulos de IA |
| `backend/tests/` | Pruebas Python |
| `frontend/` | Pantallas PHP por rol y recursos compartidos |
| `database/` | Esquemas y migraciones históricos; revisar compatibilidad antes de aplicar |
| `docs/` | Navegación documental y convenciones de mantenimiento |
| `entregables/` | Documentos y paquetes de una entrega técnica concreta |
| `tools/` | Scripts administrativos y de generación; algunos modifican datos |
| `tools/tests/` | Pruebas auxiliares Node y escenarios de navegador |
| `ml/` | Directorios reservados para datasets, notebooks y modelos |
| `java-oracle/` | Código complementario, separado del flujo principal Flask/PostgreSQL |

## Ubicaciones que requieren atención

### SQL de instalación e histórico

El instalador de referencia de la entrega es `entregables/04_BASE_DATOS_POSTGRESQL.sql`, documentado en el manual. Se conservan `database/schema.sql`, `backend/database/schema.sql` y las migraciones históricas para no eliminar referencias existentes. No se asume que sean equivalentes entre sí.

Para una base existente, respaldar primero y revisar los cambios necesarios. El seed histórico no es el procedimiento recomendado para crear el administrador.

### Compilación CSS

La ruta recomendada es ejecutar `npm ci` y `npm run build:css` desde la raíz. El resultado es `frontend/assets/css/app.css`, que no se versiona.

También existe configuración npm/Tailwind dentro de `frontend/`. Se conserva por compatibilidad; no es necesario instalar dependencias en ambos lugares. Antes de modificar estilos o configuración, usar y comprobar el flujo principal desde la raíz.

### Manuales y archivos de entrega

`docs/README.md` centraliza los enlaces sin duplicar manuales. Los documentos existentes conservan sus rutas para no romper referencias ni el generador de entregables.

El ZIP de código no representa automáticamente el último commit. Su actualización debe hacerse como una entrega explícita, comprobando el manifiesto. Para futuras entregas se pueden adjuntar paquetes a GitHub Releases en lugar de acumular nuevos ZIP en el árbol.

## Qué se guarda en Git

- Código, pruebas, configuración de ejemplo y dependencias declaradas.
- Migraciones y SQL revisado sin datos personales.
- Manuales y plantillas necesarias para el sistema.
- Archivos de bloqueo npm para instalaciones reproducibles.

## Qué permanece local

- `.env` y variantes con secretos.
- `venv/`, `node_modules/` y cachés de pruebas.
- Logs y cachés generados de IA.
- Documentos subidos por usuarios y modelos generados cubiertos por `.gitignore`.

Excluir archivos en `.gitignore` no borra versiones antiguas del historial. Si se detecta un secreto publicado, revocarlo y evaluar por separado la limpieza del historial.
