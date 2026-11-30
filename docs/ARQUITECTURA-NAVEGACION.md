# Arquitectura de navegación — Sistema de Tesis UNHEVAL

**Decisión:** ADR-001 · **Estado:** aplicado · **Fecha:** 2026-11-28

## 1. Problema encontrado

| Síntoma | Causa raíz |
|---|---|
| Pestañas "similares" repetidas | 5 mecanismos distintos de pestañas + barras "ruta" que repetían el menú lateral |
| Desorden visual | 3 scripts reordenaban el DOM en runtime (`orden-modulos`, `etapa-orden`, `secciones-plegables`) compitiendo con el HTML |
| 3 modelos de etapas a la vez | 3 etapas operativas, 6 etapas del manual SGC y 6 subprocesos SGC conviviendo en la misma pantalla |
| UI densa y aburrida | Bloques de texto explicativo, avisos largos y mensajes duplicados dentro de cada etapa |

## 2. Un único modelo de proceso

Fuente autorizada: `procedimientos_de_gesti_n_de_tesis_psicolog_a_posgrado.md` (6 etapas institucionales).
El sistema opera con **3 etapas para el tesista**, que son el agrupamiento operativo de esas 6 etapas:

| Etapa operativa (UI) | Etapas del manual | Actor principal | Resultado |
|:---:|---|---|---|
| **1. Proyecto** | 1 Registro · 2 Designación · 3 Aptitud | Tesista → Secretaría → Jurado | Resolución decanal |
| **2. Borrador** | 4 Ejecución · Similitud · Ética | Tesista → Jurado | Dictamen de suficiencia |
| **3. Sustentación** | 5 Sustentación/Acta · 6 Grado/Depósito | Jurado → Decanato | Acta y depósito |

> La navegación y el seguimiento operativo usan únicamente las **3 etapas** (Proyecto, Borrador y Sustentación). La vista de 6 subprocesos SGC fue retirada para evitar etiquetas duplicadas.

## 3. Principios aplicados

1. **Un menú global.** `includes/sidebar.php` es la única fuente de navegación; genera el sidebar y la barra móvil. Formato `[ruta, icono, etiqueta, grupo]`.
2. **Un orden declarado.** El orden de las secciones está en el HTML. No se reordena el DOM con JavaScript.
3. **Un stepper informativo.** La cabecera del expediente muestra progreso y plazos; **no duplica enlaces** del menú.
4. **Cuatro pestañas por etapa, siempre iguales:** `1 Requisitos · 2 Seguimiento · 3 Observaciones · 4 Resultado` (en Sustentación, el paso 3 es `Jurado`).
5. **Un lugar para cada dato.** Los mensajes viven en `Mensajes` y en la campana global; se retiró el panel incrustado en cada etapa.
6. **Interfaz visual, no literal:** números, iconos, badges de estado y semáforo de plazos en lugar de párrafos explicativos.

## 4. Mapa de navegación resultante

| Rol | Menú (en orden de procedimiento) |
|---|---|
| **Tesista** | Mi expediente · 1 Proyecto · 2 Borrador · 3 Sustentación · Mensajes |
| **Secretaría** | Panel · 1 Expedientes · 2 Asignar jurados · 3 Flujo y visto bueno · 4 Sustentaciones |
| **Jurado** | 1 Tesis asignadas · 2 Revisión y dictamen · 3 Sustentaciones |
| **Administrador** | Panel · Supervisión · Usuarios · Feriados y plazos · Configuración IA · Auditoría |

El botón principal del panel del tesista lleva siempre a la **etapa actual** (`studentContinueBtn`), calculada en `tesista.js`.

## 5. Componentes retirados de la carga (no borrados del repositorio)

| Archivo | Motivo |
|---|---|
| `js/orden-modulos.js` | Reordenaba todas las páginas desde `footer.php` |
| `js/etapa-orden.js` | Segundo ordenador de las mismas secciones de etapa |
| `js/secciones-plegables.js`, `js/secretaria-resumen.js` | "Vista resumida" que competía con las pestañas y escondía contenido |
| `js/guia-rapida.js` | No-op: no renderizaba nada |
| `js/secretaria-ruta.js`, `js/jurado-ruta.js` | Barras de pasos que duplicaban el sidebar |
| `js/mensajes.js` (en etapas) | Duplicaba `tesista/mensajes.php` y la campana global |

**Componente que permanece como única base visual:** `js/etapa-tabs.js` (`EtapaTabs.mount`) + `js/expediente-ui.js` (stepper, estado, semáforo).

## ADR-002 — Conformación del jurado: 5 especialistas

| Categoría docente | Rol en la terna | Cantidad | Cuenta para el dictamen |
|---|---|:---:|:---:|
| PRINCIPAL | Presidente / Secretario / Vocal | 3 | Sí (quorum 3/3) |
| AUXILIAR | Complemento | 1 | No |
| AUDITOR | Complemento | 1 | No |

`ACCESITARIO` se conserva sólo como figura legal de sustitución por resolución; **no suma** a los 5.

**Implementado:**
- `secretaria/asignacion-jurado.php`: 5 selects y fila de badges `PRINCIPAL 3/3 · AUXILIAR 1/1 · AUDITOR 1/1` junto a "Proponer jurado".
- `secretaria/secretaria.js`: `renderSpecialistCounts()` calcula el inventario desde `/users/teachers` (que ya trae `category`); la propuesta llena los 5 selects y la asignación envía los 5 roles.
- `backend/services/teacher_service.py`: la propuesta elige exactamente 3 titulares + 1 auxiliar + 1 auditor (antes proponía **todos** los principales).
- `backend/utils/constants.py`: `CATEGORY_EXTRA_ROLE` dejó de estar vacío (evitaba un `KeyError` en la sugerencia); `THESIS_MIN_JURIES = 5`.
- `backend/routes/thesis_routes.py`: valida roles permitidos y coherencia de categoría para los complementos; admite 4 miembros por compatibilidad legada.
- `backend/utils/academic_config.py`: `jury_structure.total = 5`.
- Vista del jurado: `thesis_routes.py` expone `category` / `category_label`; `jurado/detalle.php` muestra la terna ordenada por rol con badges de categoría y el resumen `3/3 titulares · 1/1 auxiliar · 1/1 auditor · Dictamen N/3`; `terna-labels.js` usa la nueva estructura de 5.

## ADR-003 — Secretaría: una acción, una vista

| Antes | Ahora |
|---|---|
| `ver-expediente.php` tab "Jurados" repetía el formulario con la regla vieja de 4 | Vista de **sólo lectura** de la terna + un único CTA a `asignacion-jurado.php?id=` |
| Pestañas sin listeners (faltaba `data-tabs="auto"`) | Barra `.tabs-nav` cableada por `UI.initTabs`: **1 Requisitos · 2 Jurado · 3 Seguimiento** |
| `flujo-etapas.php` mostraba control global **y** flujo individual | Sólo control global; "Ver detalle" abre `ver-expediente.php?id=` |
| Los 6 subprocesos SGC tapaban la cabecera del expediente | Movidos al tab "Seguimiento", junto al estado por etapa |
| Panel del tesista con 3 botones redundantes (ADR-001) | Panel de Secretaría con 3 accesos en orden de procedimiento |

La gestión de jurados existe en **un solo lugar**: `asignacion-jurado.php` (regla de 5 especialistas, ADR-002).

## ADR-004 — Orden de responsables (flujo por rol)

| # | Rol | Qué hace | Qué NO hace |
|:---:|---|---|---|
| 1 | **Tesista** | Registra el proyecto, sube requisitos, subsana observaciones, solicita sustentación | No valida ni dictamina |
| 2 | **Secretaría** | Valida requisitos, designa jurado, controla plazos, programa defensa, registra acta | No emite dictamen académico |
| 3 | **Jurado** | Revisa documentos y emite dictamen por etapa | No administra expedientes ni asigna jurados |
| 4 | **Secretaría / Dirección** | Cierra el acta, gestiona grado y depósito | — |
| — | **Administración** | Usuarios, roles, feriados, auditoría, IA y supervisión global | **No ejecuta acciones académicas**: sólo observa el trabajo de los demás |

Administración **no manda** en el procedimiento: su rol es de soporte y vigilancia. El panel central sólo muestra indicadores; la navegación vive en el sidebar y el historial en `auditoria.php`.

## ADR-005 — Alertas de plazos y mensajería por estudiante

**Alertas (solo lectura):** el panel de Secretaría muestra un centro de alertas derivado de reportes existentes (`/api/reports/posgrado-kpis`, `/api/reports/traffic-light`, `/api/evaluations/overdue`): dictámenes vencidos, jurados con atraso, observaciones sin corregir y hasta 5 expedientes en semáforo rojo/ámbar con enlace a `ver-expediente.php`. No escribe en la BD, no añade endpoints ni cambia roles; si falla un reporte, muestra "—" y el panel sigue operativo.

**Mensajería:** el panel de Secretaría se organiza **por estudiante** (lista de conversaciones con no leídos y búsqueda por nombre/código). Al elegir un expediente, el destinatario se fija al titular de la tesis; el backend valida esa relación en `POST /api/messages/` y devuelve 400 si el `recipient_id` no corresponde al estudiante titular. El tesista sigue teniendo una sola conversación con Secretaría.

## 6. Pendiente (siguiente iteración, fuera de este cambio)

- Retirar el prototipo `posgrado/index.php` (6 pestañas) o convertirlo sólo en consola de reportes institucionales.
- Unificar los 6 mapas de estados de etapa en un único `workflow.js` consumido por los 3 roles.
- ~~Dar sidebar a `ia/` y `reportes/`~~ **IA retirado**: el centro de IA y sus tres herramientas se eliminaron; solo se conserva `administrador/asistente-ia.php` (API key y configuración del agente). Reportes: Admin/Secretaría.
- Reducir el texto legal de `posgrado/index.php` a un resumen + documento descargable.
