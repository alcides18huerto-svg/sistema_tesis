# Revisión del código fuente y actualización de la entrega

Fecha de revisión: 3 de diciembre de 2026  
Revisión publicada en `origin/main`: `e4a5f37`

## Resultado

El ZIP anterior, `02_CODIGO_FUENTE.zip`, se había generado desde `c646432`.
No contenía los cambios locales posteriores: faltaban versiones actualizadas
de varios archivos y fuentes nuevas de servicios y pruebas. El CSV no tenía
ese problema de contenido funcional: el esquema SQLAlchemy no cambió en esta
serie de correcciones.

Se publicaron los cambios revisados y se regeneró el ZIP desde la revisión
`e4a5f37`. El paquete contiene 299 archivos de fuente; su SHA-256 es:

```text
10949b94e695e13847bf8616b7caa40ba83ba7e9028bb763844e07000ad9c597
```

El archivo `MANIFIESTO.json` registra la revisión, el conteo, la huella y
los hashes de los entregables. El ZIP pasó la comprobación de integridad.

## Cambios incluidos

- Cálculo y presentación coherente de vencimientos por etapa.
- Observaciones preliminares del jurado separadas del dictamen final.
- Envío del Borrador según el flujo integrado con la rama remota.
- Pruebas backend, pruebas Node y utilidades de generación de entregables.

## Diccionario de datos

`03_DICCIONARIO_DATOS.csv` fue generado desde los modelos actuales: 23 tablas
y 218 campos. No hubo cambios de esquema que requirieran añadir campos por
estas correcciones. El CSV usa UTF-8 con BOM y punto y coma como separador.

## Validación

- Backend: 268 pruebas aprobadas.
- Node: 46 pruebas aprobadas.
- Sintaxis de los JavaScript y PHP modificados: correcta.
- El chequeo de integridad del ZIP fue satisfactorio.

La suite informa una advertencia de clave HMAC corta en una prueba de
seguridad; corresponde a su configuración de prueba y no es una credencial
de producción.

## Exclusiones y limitaciones

No se incluyeron el log local, la caché de IA con texto de una tesis ni
archivos temporales de Word. No se desplegó la aplicación ni se ejecutaron
migraciones en la base activa.

La regeneración integral no pudo sobrescribir los documentos Word porque
estaban abiertos/bloqueados. El ZIP de código, CSV, Markdown, SQL y manifiesto
sí se actualizaron; los `.docx` existentes se conservaron. Cerrar Word y
volver a ejecutar `python tools\generar_entregables.py` para regenerarlos.

Esta revisión y sus pruebas no constituyen una certificación de producción.
