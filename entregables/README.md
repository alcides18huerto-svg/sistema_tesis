# Entrega técnica — Sistema de Tesis UNHEVAL

## Contenido

| N.º | Entregable | Archivo |
|---|---|---|
| 1 | Manual de configuración e instalación | `01_MANUAL_INSTALACION_CONFIGURACION.docx` y [versión Markdown](01_MANUAL_INSTALACION_CONFIGURACION.md) |
| 2 | Código fuente | `02_CODIGO_FUENTE.zip` y [02_GUIA_CODIGO_FUENTE.md](02_GUIA_CODIGO_FUENTE.md) |
| 3 | Diccionario de datos | `03_DICCIONARIO_DATOS.docx`, `.md` y `.csv` |
| 4 | Script de la base de datos | `04_BASE_DATOS_POSTGRESQL.sql` |
| 5 | Revisión del código fuente | [informe de revisión](05_REVISION_CODIGO_FUENTE.md) |

`MANIFIESTO.json` identifica la revisión del código, la cantidad de tablas y campos y las sumas SHA-256 de los entregables. El CSV puede abrirse con Excel indicando UTF-8 y separador punto y coma.

El informe de revisión explica el desfase encontrado en el ZIP anterior,
la revisión Git incluida en el ZIP actualizado y las validaciones ejecutadas.

## Alcance de la entrega

- Documentación y estructura del sistema actual, no de una versión inicial del proyecto.
- Instalación local de referencia: Windows, Apache/XAMPP, PHP, Python y PostgreSQL.
- El SQL crea una **base vacía a nivel de tablas**, con los cuatro roles iniciales. No es un respaldo de datos reales ni una migración para una base en uso.
- El ZIP contiene el código de la aplicación. No incluye `.env`, credenciales locales, documentos de tesistas, cachés de IA, logs, `.git`, `venv` ni `node_modules`.
- El administrador inicial se crea con contraseña elegida en la instalación, sin publicar una contraseña predeterminada.
- La carpeta está bloqueada por `.htaccess` para evitar descargar código y documentación desde Apache. Entregar por un medio privado.

## Regeneración

Desde la raíz del repositorio, con las dependencias Python instaladas:

```powershell
.\venv\Scripts\python.exe -m pip install -r tools\requirements-entregables.txt
.\venv\Scripts\python.exe tools\generar_entregables.py
```

Esto actualiza el SQL, el diccionario, el ZIP y el manifiesto. No modifica la base de datos. El manual y la guía de código se mantienen de forma editorial; revisarlos cuando cambie la instalación.
