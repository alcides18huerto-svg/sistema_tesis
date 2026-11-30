# Informe de prueba sintética de uso — SISTEMA-TESIS UNHEVAL

**Fecha:** 2026-11-29
**Método:** datos sintéticos sembrados en la BD real (`sistema_tesis_db`) simulando un uso normal: 1 Secretaría, 1 tesista intruso, 2 tesistas, 5 docentes (3 principales + 1 auxiliar + 1 auditor) y 4 expedientes en estados `REGISTRADO`, `EN_REVISION`, `APROBADO` y `SUSTENTADO`. Después se ejercitaron los endpoints con tokens JWT de cada rol y se eliminó todo lo creado.

> No se tocó la información previa: al inicio había 1 usuario (admin) y 9 registros de auditoría; al final quedaba exactamente eso.

---

## 1. Comportamiento observado

| Área | Endpoint | Resultado | Observación |
|---|---|---|---|
| Autenticación | `POST /api/auth/login` (correcto) | 200 | Devuelve token y datos del usuario. |
| Autenticación | `POST /api/auth/login` (clave mala) | 401 | Mensaje genérico, sin filtrar correos. Correcto. |
| Listados | `GET /api/theses/` · admin / Secretaría | 200 (4) | Ven los 4 expedientes. |
| Listados | `GET /api/theses/` · jurado | 200 (1) | Solo ve el expediente donde fue designado. |
| Listados | `GET /api/theses/` · tesistas | 200 (2 c/u) | Solo ven sus expedientes. |
| Detalle | `GET /api/theses/<id>` propio | 200 | Correcto. |
| Detalle | `GET /api/theses/<id>` ajeno | **403** | Anti-IDOR funcionando. |
| Documentos | `GET /api/documents/thesis/<id>` | 200 (4) | Listado por expediente. |
| Documentos | `POST /api/documents/upload` (PDF) | 201 | Subida y registro correctos. |
| Flujo | `GET /api/stages/thesis/<id>/workflow` | 200 | Inicializa los pasos del expediente. |
| Flujo | `GET /api/theses/<id>/subprocess-flow` | 200 | Subprocesos SGC derivados de etapas. |
| Flujo | `GET /api/theses/<id>/resolution` | 200 | Datos de resolución decanal. |
| Bitácora | `GET/POST /api/theses/<id>/meetings` | 200 / 201 | Reunión registrada y firmada. |
| Etapa 4 | `POST /api/theses/<id>/turnitin` | 200 | 18.4 % → estado `APROBADO`. |
| Etapa 4 | `POST /api/theses/<id>/ethics` | 200 | Check-list ético persistido. |
| Jurado | `GET /api/evaluations/thesis/<id>` | 200 (5) | Una evaluación por jurado. |
| Jurado | `POST /api/evaluations/<id>/start` | 200 | Inicia la evaluación. |
| Jurado | `POST /api/evaluations/<id>/complete` | **400** | Rechaza dictamen sin informe firmado. Correcto. |
| Sustentación | `POST /api/theses/<id>/schedule-defense` | 200 | Fecha y modalidad guardadas. |
| Sustentación | `POST /api/theses/<id>/defense-act` | 200 | Acta numerada y firmada; nota 17.5. |
| Depósito | `POST /api/theses/<id>/repository` | 200 | Estado `DEPOSITADO`. |
| Reportes | `GET /api/reports/posgrado-kpis` | 200 | KPIs institucionales. |
| Reportes | `GET /api/reports/overview` | 200 | Reporte general (admin). |
| Reportes | `GET /api/reports/pdf/overview` | 400 | Tipo inválido; admite `expedientes`, `estadisticas`, `plazos`, `auditoria`. |
| Catalogías | `GET /api/calendar/holidays` sin token | **401** | Ya no es público (endurecimiento Fase 0). |
| Usuarios | `GET /api/notifications`, `/api/users` | **308** | Redirección por barra final; las rutas son `/api/notifications/`, `/api/users/`. |
| Config | `GET /api/theses/academic-config` | 200 | Ruta real. `/api/academic-config` no existe (404). |
| Jurado | `GET /api/theses/teachers-matrix` | 200 (5) | Matriz de docentes por categoría. |

---

## 2. Lo que funciona bien (mejoras ya presentes)

- **Aislamiento por rol y anti-IDOR**: el jurado ve 1 expediente, cada tesista 2, y el intento de leer un expediente ajeno devuelve 403.
- **Control documental**: no se puede cerrar un dictamen `APROBADO` sin `signed_report_id` de `INFORME_JURADO` perteneciente al jurado y etapa.
- **Regla de nota de sustentación**: se valida rango 0–20 y coherencia con `UNANIMIDAD`/`MAYORIA`/`DESAPROBADO`.
- **Flujo por pasos**: `stage_steps` se genera automáticamente y los subprocesos SGC se derivan de las etapas.
- **Bitácora y trazabilidad**: reuniones, acta, depósito y auditoría quedan registrados.

---

## 3. Fallas / incidencias detectadas

1. **Secuencias PostgreSQL desincronizadas (crítico, corregido)** — al intentar insertar el primer usuario sintético, PostgreSQL devolvió `duplicate key users_pkey (id)=(1)`: las secuencias `*_id_seq` estaban en 1 aunque ya existían filas. Se sincronizaron con `setval(pg_get_serial_sequence(...), MAX(id))`. Recomendación: añadir esta comprobación al procedimiento de despliegue/migración.
2. **Redirecciones 308 por barra final** — `/api/notifications` y `/api/users` redirigen a su variante con `/`. Los clientes del frontend usan la forma correcta, pero un consumidor externo puede confundirse. Mejora sugerida: `strict_slashes=False` o normalizar las rutas.
3. **`GET /api/calendar/holidays` exige token** — cambió respecto a la auditoría inicial (era público). Si el frontend público lo consume sin sesión, fallará; confirmar el uso previsto.
4. **Dos rutas para configuración académica** — `/api/academic-config` no existe; la única válida es `/api/theses/academic-config`. El frontend ya usa la correcta.
5. **Dependencia de `signed_report_id` no evidente en el contrato** — el endpoint rechaza el dictamen sin ese campo en el body; conviene que el panel del jurado lo envíe explícitamente y muestre un mensaje claro.

---

## 4. Limpieza

Se eliminaron, en orden seguro por claves foráneas: 9 usuarios, 2 estudiantes, 5 docentes, 4 tesis, 22 documentos, 5 jurados, 5 evaluaciones, 2 reuniones, 18 pasos de flujo, 3 etapas, 1 evento y 9 registros de auditoría, además del archivo PDF subido durante la prueba.

**Estado final verificado:** `users=1`, `audit_logs=9`, todas las demás tablas en `0`. Sin datos sintéticos residuales.
