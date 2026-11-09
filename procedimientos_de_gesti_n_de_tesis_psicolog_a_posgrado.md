# Manual de Procedimientos y Arquitectura de Sistema: Gestión de Tesis (Facultad de Psicología - Posgrado)

Este documento establece la estructura completa de gestión de tesis desde el Decanato de Psicología hasta la Unidad/Sección de Posgrado, definiendo el flujo del procedimiento por etapas y la especificación funcional por pestañas para un sistema de información o portal web.

---

## 1. Mapeo General del Flujo de Trabajo (Workflow)

El ciclo de vida del procedimiento de tesis se divide en 6 etapas principales:

```
[Etapa 1: Presentación y Registro] 
       ↓
[Etapa 2: Declaración de Aptitud y Designación de Asesor/Jurado] 
       ↓
[Etapa 3: Evaluación del Proyecto de Investigación] 
       ↓
[Etapa 4: Desarrollo, Seguimiento e Informes de Avance] 
       ↓
[Etapa 5: Sustentación y Evaluación Final] 
       ↓
[Etapa 6: Tramitación de Título / Acta de Grado]
```

---

## 2. Descripción Detallada por Etapas

### Etapa 1: Registro del Proyecto e Inclusión Institucional
* **Actores:** Estudiante / Tesista, Unidad de Posgrado, Decanato.
* **Descripción:** El maestrando o doctorando presenta el Plan o Proyecto de Tesis acompañado de los requisitos administrativos (constancia de matrícula, pago de tasas, designación preliminar de tema).
* **Entregables:** Expediente digital/físico ingresado por Mesa de Partes, Solicitud dirigida al Decano/Director de Posgrado.

### Etapa 2: Revisión Formal y Asignación de Asesor / Jurado
* **Actores:** Comité de Investigación de Posgrado, Decanato (Emisión de Resolución).
* **Descripción:** 
  1. La Sección de Posgrado valida el cumplimiento de requisitos formales y la pertinencia académica del tema.
  2. El Decanato emite la **Resolución Decanal** asignando formalmente al Asesor principal y a los miembros del Jurado Calificador.
* **Entregables:** Resolución Decanal de aprobación de plan y asignación de jurado.

### Etapa 3: Dictamen y Declaración de Aptitud del Proyecto
* **Actores:** Jurado Evaluador (3 a 4 miembros), Tesista.
* **Descripción:** 
  1. El jurado revisa el proyecto (rigor metodológico, ética psicológica, validez de instrumentos).
  2. Emiten dictámenes: *Aprobado*, *Aprobado con observaciones*, o *Desaprobado*.
  3. Tras subsanar observaciones, se emite el **Informe de Aptitud**.
* **Entregables:** Dictámenes formales de evaluación y Acta de Aprobación del Proyecto.

### Etapa 4: Ejecución, Antiplagio (Turnitin) y Control de Avances
* **Actores:** Tesista, Asesor, Comité de Ética, Unidad de Investigación.
* **Descripción:**
  1. El tesista ejecuta la investigación (recolección y análisis de datos).
  2. El asesor aprueba los informes periódicos de avance.
  3. **Control Antiplagio:** Someter el borrador final al sistema de coincidencia textual (máximo permitido según reglamento, ej. ≤ 15%-20%).
  4. **Aprobación de Ética:** Validación de las consideraciones éticas aplicadas a la muestra psicológica.
* **Entregables:** Reporte de Antiplagio con firma del asesor, Constancia de Ética, Borrador Final de Tesis.

### Etapa 5: Sustentación Pública del Grado
* **Actores:** Tesista, Jurado Calificador, Decano / Director de Posgrado, Secretario Académico.
* **Descripción:**
  1. Emisión de la Resolución Decanal que fija fecha, hora y modalidad de la sustentación.
  2. Exposición oral y defensa ante el jurado.
  3. Deliberación confidencial e ingreso de notas al sistema.
* **Entregables:** Acta de Sustentación (Aprobado por Unanimidad, Mayoría, o Desaprobado).

### Etapa 6: Emisión del Grado Académico y Depósito Institucional
* **Actores:** Decanato, Registro Académico, Repositorio Institucional (SUNEDU/RENATI o equivalente).
* **Descripción:**
  1. Entrega de la versión final empastada y digital según normas de estilo (ej. APA 7.ª edición).
  2. Carga automática al Repositorio Institucional.
  3. Tramitación de la emisión del diploma del Grado de Maestro o Doctor.
* **Entregables:** Constancia de Depósito en Repositorio, Expediente para colación de Grado.

---

## 3. Especificación de Módulos por Pestañas del Sistema

Para el desarrollo del sistema web de gestión de tesis, la interfaz debe estructurarse mediante las siguientes **6 pestañas jerárquicas**:

```
 ___________________________________________________________________________________
| [1] Mesa de Partes | [2] Asignación | [3] Revisión | [4] Seguimiento | [5] Sustentaciones | [6] Reportes |
|____y Registro______|__y Resoluciones|__y Dictamen__|____y Plagio____|___y Actas__________|__e Informes__|
```

### Pestaña 1: Mesa de Partes y Registro de Solicitudes
* **Objetivo:** Captura y recepción de expedientes de los tesistas.
* **Funcionalidades:**
  * Formulario de subida de archivos PDF (Plan de tesis, recibos, requisitos).
  * Generación automática de número de Expediente Único (CUT).
  * Dashboard de seguimiento de estado para el alumno (*En revisión*, *Observado*, *Derivado*).

### Pestaña 2: Asignación de Asesores, Jurados y Resoluciones
* **Objetivo:** Gestión administrativa de docentes y emisión de actos administrativos.
* **Funcionalidades:**
  * Matriz de coincidencia por líneas de investigación en Psicología (ej. *Psicología Clínica*, *Educativa*, *Organizacional*, *Neurociencias*).
  * Módulo de asignación de carga docente para evitar sobrepasos de límite de tutorías.
  * Generador automático de plantillas de **Resolución Decanal** en PDF.

### Pestaña 3: Revisión de Proyectos y Dictámenes de Jurado
* **Objetivo:** Evaluación metodológica y técnica por parte de los jurados.
* **Funcionalidades:**
  * Bandeja de entrada para jurados con visualizador de PDF integrado.
  * Formulario digital de observaciones con matriz de correcciones (Línea, Página, Observación).
  * Botones de acción: *Aprobar*, *Observar*, *Rechazar*.
  * Historial de versiones del archivo subido por el estudiante.

### Pestaña 4: Seguimiento, Control de Ética y Antiplagio
* **Objetivo:** Registro de avances de la investigación y controles de calidad.
* **Funcionalidades:**
  * Bitácora digital de reuniones Asesor-Tesista (fechas, acuerdos y firmas electrónicas).
  * Módulo de carga de informes de similitud/antiplagio (ej. Turnitin) con porcentaje de coincidencia.
  * Check-list de validación ética (Consentimientos informados, protección de datos de pacientes/participantes).

### Pestaña 5: Programación de Sustentaciones y Generación de Actas
* **Objetivo:** Organización de defensas públicas y cierre de la evaluación.
* **Funcionalidades:**
  * Calendario interactivo de reservas de auditorios o aulas virtuales (Zoom/Teams).
  * Notificación automática a miembros del jurado y tesista con el link y fecha.
  * Módulo de firma digital del **Acta de Sustentación** por parte del jurado en tiempo real.

### Pestaña 6: Reportes, Indicadores e Informes de Sistema
* **Objetivo:** Visualización de métricas para la Dirección de Posgrado y el Decanato.
* **Funcionalidades:**
  * **Filtros por:** Programa (Maestría/Doctorado), Área de Psicología, Rango de fechas, Estado del trámite.
  * **Métricas clave (KPIs):**
    * Tiempo promedio de revisión por jurado.
    * Tasa de aprobación en primera instancia.
    * Tesis concluidas vs. Tesis en desarrollo por línea de investigación.
  * Botón de **Exportación masiva de informes en `.md` (Markdown)**, CSV y PDF.

---

## 4. Estructura del Informe de Estado del Sistema (Formato `.md`)

El sistema debe permitir la exportación de reportes de estado en formato Markdown (`.md`) para facilitar su integración con repositorios de datos o documentación técnica. La plantilla predefinida es la siguiente:

```markdown
# Reporte de Estado del Sistema de Gestión de Tesis - Posgrado Psicología
**Fecha de Generación:** YYYY-MM-DD
**Generado por:** Dirección de Posgrado / Decanato de Psicología

---

## 1. Resumen Ejecutivo
- **Total de Expedientes Activos:** [Cantidad]
- **Tesis Aprobadas este Período:** [Cantidad]
- **Tesis en Fase de Revisión:** [Cantidad]
- **Tiempo Promedio de Tramitación:** [Días]

---

## 2. Desglose por Etapas de Proceso

| Etapa | Cantidad de Tesis | En Tiempo Reglementario | Fuera de Plazo |
| :--- | :---: | :---: | :---: |
| 1. Registro y Recepción | [N°] | [N°] | [N°] |
| 2. Emisión de Resolución | [N°] | [N°] | [N°] |
| 3. Dictamen de Jurados | [N°] | [N°] | [N°] |
| 4. Control Antiplagio/Ética | [N°] | [N°] | [N°] |
| 5. Programación Sustentación | [N°] | [N°] | [N°] |
| 6. Depósito en Repositorio | [N°] | [N°] | [N°] |

---

## 3. Alertas y Cuellos de Botella
- **Jurados con retraso en dictamen (> 15 días):** [N° Docentes]
- **Proyectos con observaciones pendientes de corrección (> 30 días):** [N° Estudiantes]

---

## 4. Distribución por Líneas de Investigación en Psicología
- **Psicología Clínica y de la Salud:** [X]%
- **Psicología Educativa y Desarrollo Humanidad:** [X]%
- **Psicología Social, Comunitaria y Organizacional:** [X]%
- **Neurociencias y Psicología Cognitiva:** [X]%
```