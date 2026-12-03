# Manual de configuración e instalación
## Sistema Integral de Gestión de Tesis — UNHEVAL

### 1. Objetivo y alcance

Permitir a un responsable técnico instalar una copia nueva del sistema, configurar sus servicios, crear el administrador y comprobar su funcionamiento.

Este procedimiento no migra ni reemplaza una base de datos existente. Antes de intervenir una instalación en uso, respaldar la base y los archivos subidos. No ejecutar el SQL de instalación sobre producción.

### 2. Arquitectura

```text
Navegador
   → Apache / PHP (frontend)
   → proxy.php / inicio de sesión PHP
   → API Flask en 127.0.0.1:5000
   → PostgreSQL en 127.0.0.1:5432
   → almacenamiento de documentos en backend/uploads
```

PHP mantiene la sesión del portal y el backend aplica la autorización con JWT. PostgreSQL conserva registros y rutas de documentos; los archivos físicos deben respaldarse por separado.

### 3. Requisitos

| Componente | Referencia para instalación | Uso |
|---|---|---|
| Windows | Windows 10/11 o servidor compatible | Entorno local de referencia |
| XAMPP / Apache | Apache 2.4 y PHP 8.x | Portal web |
| PHP | Extensión cURL activa y sesiones habilitadas | Comunicación con la API |
| Python | Python 3.12 recomendado para reproducir el entorno revisado | Backend y herramientas |
| PostgreSQL | PostgreSQL 18 es la versión del entorno revisado | Persistencia |
| Node.js / npm | Node.js 20 o superior recomendado | Compilación de CSS |
| Git | Opcional para usar el ZIP; requerido para regenerar la entrega | Versionado |
| Red | Internet durante instalación de dependencias | pip y npm |

Las versiones de Python, Node y PostgreSQL son referencias, no una certificación de todas las combinaciones. Los paquetes Python declarados están en `backend/requirements.txt`; los de CSS en `package-lock.json`.

Recomendación orientativa: 4 GB de RAM como mínimo para pruebas, 8 GB recomendados y espacio adicional según el volumen de PDF/Word. Los módulos IA opcionales pueden requerir más memoria. El repositorio no contiene una prueba de capacidad que garantice concurrencia específica.

Puertos locales:

| Servicio | Puerto habitual | Exposición recomendada |
|---|---|---|
| Apache | 80 / 443 | Navegadores autorizados |
| Flask | 5000 | Solo loopback detrás de PHP |
| PostgreSQL | 5432 | Solo backend y administración autorizada |

### 4. Preparar el código

1. Extraer `02_CODIGO_FUENTE.zip`.
2. Colocar el contenido en `C:\xampp\htdocs\SISTEMA-TESIS-UNHEVAL`.
3. Verificar que existan `backend`, `frontend`, `database`, `package.json` y `.env.example` directamente dentro de esa carpeta; evitar una carpeta duplicada.
4. Conservar la carpeta `entregables` recibida por separado para ejecutar el SQL descrito aquí.

Alternativa con Git:

```powershell
Set-Location C:\xampp\htdocs
git clone https://github.com/alcides18huerto-svg/sistema_tesis.git SISTEMA-TESIS-UNHEVAL
Set-Location C:\xampp\htdocs\SISTEMA-TESIS-UNHEVAL
```

En los siguientes comandos se parte de la raíz del proyecto. Si se usa el ZIP, abrir allí PowerShell:

```powershell
Set-Location C:\xampp\htdocs\SISTEMA-TESIS-UNHEVAL
```

### 5. Instalar dependencias Python

```powershell
py -3.12 -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

No es necesario activar el entorno virtual ni cambiar la política de ejecución de PowerShell.

TensorFlow, PyTorch y OpenCV no son obligatorios para el flujo académico; están comentados como opcionales en los requisitos.

### 6. Variables de entorno

```powershell
Copy-Item .env.example .env
.\venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48)); print(secrets.token_urlsafe(48))"
```

Copiar una clave distinta a `SECRET_KEY` y `JWT_SECRET_KEY`. Editar `.env` localmente, sin compartir su contenido.

| Variable | Configuración / finalidad |
|---|---|
| `SECRET_KEY` | Secreto aleatorio de la aplicación; obligatorio |
| `JWT_SECRET_KEY` | Firma de JWT; obligatorio y distinto al anterior |
| `DB_USER` | Usuario PostgreSQL propietario de la base |
| `DB_PASSWORD` | Contraseña real de ese usuario; obligatoria |
| `DB_HOST` | `127.0.0.1` para instalación local |
| `DB_PORT` | `5432`, salvo instalación distinta |
| `DB_NAME` | `tesis_unheval_db` |
| `FLASK_HOST` | `127.0.0.1` para evitar publicar directamente la API |
| `FLASK_PORT` | `5000` |
| `FLASK_DEBUG` | `0`; reiniciar el backend al cambiar Python |
| `CORS_ORIGINS` | Orígenes autorizados, sin rutas; no usar `*` |
| `MAX_CONTENT_LENGTH` | Límite backend en bytes; plantilla: `157286400` (150 MiB) |
| `MAX_LOGIN_ATTEMPTS` | Límite de solicitudes de login por minuto; no confundir con bloqueo por cuenta |
| `MAX_FORGOT_ATTEMPTS`, `MAX_RESET_ATTEMPTS` | Rate-limit de recuperación y restablecimiento |
| `RESET_CODE_TTL_MINUTES` | Caducidad del código de recuperación |
| `RESET_CODE_MAX_ATTEMPTS`, `RESET_CODE_RESEND_SECONDS` | Intentos y espera del código |
| `SMTP_HOST`, `SMTP_PORT` | Servidor y puerto de correo |
| `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Credenciales y remitente institucionales |
| `SMTP_USE_TLS`, `SMTP_TIMEOUT` | TLS y tiempo de espera de SMTP |
| `TRUST_X_FORWARDED_FOR` | Mantener `0` salvo proxy confiable configurado |
| `JWT_LEEWAY_SECONDS` | Tolerancia pequeña de reloj; plantilla: `5` |
| `AI_MODEL_DIR`, `AI_CACHE_DIR` | Rutas de artefactos y caché de módulos IA |
| `BACKEND_BASE_URL` | Dirección del backend para el proceso PHP; ver advertencia siguiente |

**Importante sobre PHP:** `frontend/includes/app_config.php` lee `BACKEND_BASE_URL` mediante `getenv()`. No carga automáticamente el `.env` de Python. Si el backend no está en `http://127.0.0.1:5000`, definir también la variable para Apache, por ejemplo con `SetEnv BACKEND_BASE_URL http://127.0.0.1:5001` en su configuración y reiniciar Apache.

La conexión actual se construye como URI. Si la contraseña PostgreSQL contiene caracteres reservados de URI (`@`, `:`, `/`, `#`, `%`), comprobar su codificación para la conexión; no asumir que la interpolación del código los escapará.

### 7. Crear la base de datos

Iniciar el servicio PostgreSQL. Crear un usuario dedicado con contraseña introducida en consola:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\createuser.exe" -U postgres -P tesis_app
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres -O tesis_app -E UTF8 tesis_unheval_db
```

Registrar `DB_USER=tesis_app` y su contraseña en `.env`. El usuario de aplicación no debe ser superusuario.

Crear las tablas **solo en la base nueva**:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h 127.0.0.1 -U tesis_app -d tesis_unheval_db -v ON_ERROR_STOP=1 -f .\entregables\04_BASE_DATOS_POSTGRESQL.sql
```

Si los entregables están fuera de la raíz, reemplazar la ruta de `-f` por su ubicación real.

El script crea tablas, secuencias, claves, restricciones e índices de los modelos actuales y registra los cuatro roles. No contiene cuentas reales, claves de API, documentos ni contraseñas predeterminadas. Es transaccional y no contiene `DROP TABLE`.

**No mezclar instaladores:** para esta entrega usar el SQL anterior. No ejecutar después `database/schema.sql`, todas las migraciones históricas ni `database/seed.sql` indiscriminadamente. El esquema histórico no equivale al consolidado y el seed histórico restablece una contraseña conocida del administrador.

Los feriados se registran desde Administración para el año y ámbito que corresponda. Verificar el calendario institucional antes de operar plazos de días hábiles.

### 8. Crear el administrador

```powershell
.\venv\Scripts\python.exe tools\crear_administrador_inicial.py
```

El asistente pide correo, nombres, apellidos y contraseña sin mostrarla en pantalla. Solo permite crear la primera cuenta administradora: no restablece cuentas existentes y no escribe contraseñas en SQL.

Después del primer ingreso, crear Secretaría, jurados y tesistas desde la gestión de usuarios, asignando únicamente los permisos necesarios.

### 9. Preparar CSS y Apache

Ejecutar npm **en la raíz**, donde está `package.json`:

```powershell
npm ci
npm run build:css
```

Se genera `frontend/assets/css/app.css`. El ZIP también incluye ese archivo si estaba compilado al generar la entrega.

En `C:\xampp\php\php.ini`:

```ini
extension=curl
upload_max_filesize=150M
post_max_size=160M
```

Comprobar que cURL no esté declarado dos veces. Ajustar tiempos de espera según el tamaño de documentos y política de infraestructura; reiniciar Apache después de editar `php.ini`.

Iniciar Apache desde el panel XAMPP. Confirmar que el directorio tenga habilitado `AllowOverride` para aplicar `.htaccess`. No habilitar listado de directorios ni exponer archivos `.env`, código backend, entregables o copias de seguridad.

Dar permisos de escritura al usuario que ejecuta Flask solo en los directorios necesarios: `backend/uploads`, caché y artefactos IA que efectivamente se utilicen. No dar control total indiscriminado sobre el proyecto.

### 10. Iniciar el backend

En una terminal independiente, desde la raíz:

```powershell
.\venv\Scripts\python.exe backend\app.py
```

Mantener esa terminal abierta durante la prueba local. Con `FLASK_DEBUG=0`, detener con Ctrl+C e iniciar nuevamente después de cambios de backend.

El servidor Flask incorporado es para desarrollo/pruebas locales, no un servidor productivo. Para producción, desplegar bajo un servidor WSGI apropiado y proxy HTTPS; planificar por separado servicio de arranque, certificados, monitoreo y almacenamiento persistente del rate-limit (la configuración actual usa memoria).

### 11. Verificación de instalación

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/health
C:\xampp\php\php.exe -m
.\venv\Scripts\python.exe -m pytest backend\tests -q
```

La salud debe responder `status: ok`. Esto confirma que Flask responde, pero **no sustituye** una prueba de conexión, login y escritura en la base.

Abrir:

```text
http://localhost/SISTEMA-TESIS-UNHEVAL/frontend/index.php
```

Lista de aceptación:

- [ ] Ingresar con el administrador creado.
- [ ] Crear los usuarios por rol y perfiles correspondientes.
- [ ] Registrar un expediente de prueba.
- [ ] Asignar manualmente Presidente, Secretario, Vocal y dos accesitarios distintos.
- [ ] Confirmar que las reservas no pueden acceder ni evaluar sin activación formal.
- [ ] Subir documentos y comprobar Ver / Descargar.
- [ ] Verificar archivos separados por etapa en Secretaría.
- [ ] Confirmar que aprobar Proyecto no marca Borrador como revisado.
- [ ] Comprobar que Borrador muestra 18 meses de forma informativa, sin contador automático.
- [ ] Cargar y verificar feriados antes de comprobar plazos de revisión de 15 días hábiles.
- [ ] Probar correo de recuperación si SMTP está configurado.

Las pruebas automatizadas usan configuración aislada; no son una prueba de carga ni certifican el despliegue PHP/Apache completo.

### 12. IA opcional

El flujo principal no necesita una clave externa para iniciar sesión y tramitar expedientes. La configuración del asistente LLM se administra desde su módulo de administración. La clave se almacena cifrada; tratarla como secreto.

No enviar documentos de tesistas a un proveedor externo sin autorización institucional y revisión de privacidad. La decisión académica corresponde al jurado, no a la IA.

### 13. Respaldo y restauración

Respaldo PostgreSQL (guardar fuera de `htdocs`):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h 127.0.0.1 -U tesis_app -d tesis_unheval_db -Fc -f C:\respaldos\tesis_unheval.dump
```

Crear previamente `C:\respaldos`. Copiar además `backend/uploads` y custodiar `.env` en un lugar seguro. Si se conservan credenciales IA cifradas, custodiar también la clave de cifrado derivada de la configuración.

Restaurar **en una base nueva de recuperación**, nunca sobre la activa sin plan aprobado:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres -O tesis_app tesis_unheval_recuperacion
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -h 127.0.0.1 -U tesis_app -d tesis_unheval_recuperacion --no-owner --exit-on-error C:\respaldos\tesis_unheval.dump
```

Restituir los archivos físicos y probar la copia antes de cambiar la configuración del servicio. El SQL de estructura de esta entrega no sustituye a `pg_dump`.

### 14. Solución de problemas

| Síntoma | Comprobación / acción |
|---|---|
| Falta `SECRET_KEY`, `JWT_SECRET_KEY` o `DB_PASSWORD` | Revisar `.env` en la raíz y reiniciar Python |
| Conexión PostgreSQL rechazada | Servicio, puerto, nombre, propietario, contraseña y reglas `pg_hba.conf` |
| Error de columna o tabla inexistente | No mezclar esquema histórico con actual; revisar instalación o migración sobre copia respaldada |
| Error 502 / backend no disponible | Iniciar Flask y verificar URL que ve PHP |
| PHP no puede comunicarse con Flask | Extensión cURL y variable de entorno de Apache |
| Error 413 / archivo rechazado | Límites PHP y Flask, tipo real permitido y tamaño; no basta cambiar extensión |
| Puerto 5000 ocupado | Identificar el proceso antes de cerrarlo; no terminar procesos ajenos |
| Página sin estilos | Ejecutar `npm ci` y `npm run build:css` desde la raíz |
| Cambios no visibles | Reiniciar Flask si cambió Python y recargar el navegador con Ctrl+F5 |
| Recuperación sin correo | Revisar SMTP y remitente; sin configurar no se enviará el código |

### 15. Entrega y seguridad operativa

Entregar los archivos por canal privado. No publicar ZIPs, dumps, documentos, cachés ni `.env` bajo una URL pública. La carpeta `entregables` contiene un `.htaccess` de denegación; verificar su aplicación en el servidor real.

La instalación queda aceptada después de completar la lista del apartado 11 y acordar responsables de respaldo, cuentas, feriados, actualización de dependencias y soporte.
