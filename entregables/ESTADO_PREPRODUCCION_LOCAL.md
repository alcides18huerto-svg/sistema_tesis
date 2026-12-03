# Estado de preproducción — UNHEVAL

**Estado: pendiente de autorización para producción.**

El código revisado está publicado en `origin/main`, revisión `e4a5f37`.
No se desplegó el sistema ni se ejecutaron migraciones sobre PostgreSQL activo.

## Correcciones entregadas

### Entrega 1: modal de Acta

- Se eliminó la referencia fuera de ámbito a `juryFinished`.
- El modal consulta explícitamente los dictámenes de Sustentación.
- Solo habilita el registro con tres aprobaciones, cargos efectivos distintos
  y docentes distintos; bloquea ante error de consulta.
- Protege contra doble envío y mantiene solo lectura después del registro.
- Validación: 28 pruebas Node y prueba de navegador con API simulada.

La corrección de interfaz no sustituye el refuerzo pendiente del quorum del
backend. La descarga de acta existente sigue siendo un TXT; no es un documento
institucional firmado digitalmente.

### Entrega 2: observaciones y dictamen

- Guardar observaciones mantiene la evaluación en `EN_CURSO`, sin cerrar el
  dictamen ni iniciar la subsanación del tesista.
- El cierre se realiza con «Enviar dictamen final».
- Se incorporaron los controles de observaciones a la vista de evaluación:
  existía su JavaScript, pero no sus campos en el HTML.
- Nueva eliminación autenticada:
  `DELETE /api/evaluations/<evaluation_id>/observations/<observation_id>`.
- Solo el jurado propietario activo puede eliminar notas preliminares,
  dentro del plazo y pertenecientes al ciclo y fase actuales.
- Las notas de ciclos anteriores, resueltas o de dictámenes finalizados
  permanecen protegidas. No se reabren registros históricos automáticamente.
- El cliente elimina el elemento únicamente después de confirmar el servidor.
- La finalización deja campos y acciones de edición en solo lectura.
- No se modificó el esquema ni se añadieron columnas.

### Verificación de esta entrega

- Suite backend: **252 pruebas aprobadas** con SQLite temporal; una advertencia
  de longitud de clave en una prueba de firma JWT.
- Regresión del modal de Acta: **28 pruebas Node aprobadas**.
- Navegador con HTML/JS reales y API simulada: múltiples observaciones,
  dictamen posterior, eliminación confirmada por servidor simulado, protección
  del historial y solo lectura tras finalizar.
- Sin errores de consola ni solicitudes fallidas en la prueba de navegador.
- Sintaxis PHP y JavaScript de las vistas modificadas comprobada.

### Entrega 3: plazos y semáforos

- Se corrigió «15/15 días · quedan 0» cuando el servidor no tiene un plazo:
  ahora se muestra «Sin plazo asignado», sin progreso ficticio.
- Cero días hábiles no implica vencimiento. Se distingue «Vence hoy» del
  plazo vencido y del caso sin más días hábiles antes de la fecha límite.
- `DeadlineService` centraliza consultas del listado, detalle, fases,
  reportes e indicadores sobre `evaluations.due_date`.
- Solo se consideran evaluaciones pendientes/en curso de la fase actual,
  de evaluadores efectivos y con presentación a revisión registrada.
- Se excluyen reservas, fases antiguas y dictámenes concluidos.
- Iniciar la evaluación ya no desplaza `start_date` ni `due_date` existentes.
- Secretaría, Supervisión y Jurado comparten la presentación del semáforo.
- Se alineó la referencia visual de Sustentación con los 15 días del backend.
- Las fechas históricas no se modificaron ni se recalcularon.
- Pruebas: suite completa de 268 casos backend aprobada, 16 regresiones
  específicas de plazos y 46 pruebas Node de semáforos/modal.

La comparación de instantes utiliza la misma convención UTC sin zona ya
empleada por el bloqueo de dictámenes; no convierte fechas históricas. Antes
de producción se debe verificar la configuración institucional de zona
horaria y el calendario de feriados vigente.

## Aportes del compañero

`APORTES_BRAYAN_LOCAL.zip` adjunta los 11 commits no merge de
`brayansilvabasilio` alcanzables desde el HEAD local y sus 54 rutas.

Consultar `APORTES_BRAYAN_LOCAL.md` y el manifiesto del ZIP:

- Los parches y versiones históricas son evidencia del aporte original.
- La carpeta `actual_integrado` contiene versiones actuales, incluyendo
  correcciones de otros autores y las modificaciones locales posteriores.
- No sustituir el proyecto con las versiones históricas ni ejecutar sus
  migraciones automáticamente.
- No se verificaron aportes nuevos que pudieran existir solo en GitHub.

## Pendientes antes de producción

| Área | Condición de aceptación pendiente |
|---|---|
| Quorum backend | Rechazar cero, menos de tres, cargos repetidos o evaluaciones de otra fase en cada cierre. |
| Acta oficial | Documento verificable y descarga autenticada; definir el mecanismo institucional de firma. |
| Estados | Una única transición autorizada que sincronice tesis, fases y pasos. |
| Plazos | Fuente de vencimiento y semáforos unificados en entrega 3; falta validar calendario institucional y zona horaria del despliegue. |
| Instalación | Registrar `Message`, incluir `messages` y alinear restricciones, modelos y migraciones. |
| Entregables de BD | Regenerar SQL y diccionario después de consolidar la estructura; el paquete anterior de 23 tablas no incluye mensajería. |
| Prueba PostgreSQL | Instalación vacía y migración de una copia restaurada con comprobación de datos. |
| Prueba E2E | Recorrido autenticado real de los cuatro roles en las tres fases. |
| Operación | Servidor WSGI/HTTPS, permisos mínimos, límites de carga y restauración de respaldo comprobados. |

Las pruebas unitarias y de interfaz simulada no certifican por sí solas la
operación institucional completa.

## Resguardos locales

Antes de las correcciones se guardaron copias locales privadas del proyecto.
Incluyen configuración local; no adjuntarlas ni publicarlas. Se excluyeron
Git, entornos virtuales y dependencias regenerables.

No fue necesario modificar ni migrar PostgreSQL en estas tres entregas.
Antes de una intervención de BD se requiere además un `pg_dump` local y
restauración de prueba.

## Aplicación de los cambios

Las modificaciones están publicadas en `origin/main` en la revisión indicada.
Con `FLASK_DEBUG=0`, reiniciar el backend local después de revisar esta
entrega y recargar el navegador con Ctrl+F5. No se reinició el proceso activo
ni se modificaron datos para simular el resultado.
