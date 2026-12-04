# Guía de contribución

## Antes de cambiar código

1. Lee el [README](README.md), la [estructura](docs/ESTRUCTURA.md) y el manual de instalación.
2. Trabaja en una rama con un nombre descriptivo: `fix/plazos-jurado`, `feat/reportes` o `docs/instalacion`.
3. Mantén los cambios relacionados en un mismo commit y evita incluir archivos generados.
4. Usa datos de prueba; no publiques credenciales ni información de tesistas.

## Convenciones

- Mantén el estilo y los nombres del módulo existente.
- Coloca reglas de negocio en `backend/services/`, no en las vistas PHP.
- Respeta las comprobaciones de autorización del backend.
- Documenta los cambios de configuración en `.env.example` sin valores secretos.
- Para cambios de base de datos, explica aplicación, compatibilidad y respaldo. No ejecutes migraciones sobre producción desde una prueba.
- Actualiza los enlaces documentales si cambias una ruta.

## Validaciones

Desde la raíz, con las dependencias instaladas:

```powershell
.\venv\Scripts\python.exe -m pytest
node --test tools/tests/*.test.cjs
npm run build:css
```

Ejecuta además las pruebas específicas del módulo modificado. Para cambios PHP, comprueba sintaxis con `php -l ruta/al/archivo.php`; para cambios visuales, verifica el resultado en navegador. Los escenarios auxiliares están en [tools/tests/README.md](tools/tests/README.md).

Estas instrucciones no afirman que exista integración continua ni sustituyen las verificaciones de despliegue.

## Al proponer un cambio

Incluye un resumen, el motivo, las pruebas ejecutadas y cualquier impacto en configuración o datos. Distingue las verificaciones completadas de las pendientes.

Los entregables se regeneran únicamente cuando se prepara una entrega; no es necesario modificar los ZIP o documentos Word en cada corrección.
