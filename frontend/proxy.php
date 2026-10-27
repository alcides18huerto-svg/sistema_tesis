<?php
/**
 * proxy.php — Reenvío transparente de peticiones AJAX hacia Flask en 127.0.0.1:5000.
 * -----------------------------------------------------------------------------------
 * Permite que cualquier cliente externo (red LAN, celular, compañero, Ngrok)
 * se comunique con la API Flask mediante el mismo puerto 80 de Apache, sin
 * problemas de Firewall en el puerto 5000, sin problemas de CORS ni de Mixed Content.
 */

// Desactivar límite de tiempo de ejecución para descargas o revisiones de IA largas
set_time_limit(120);

// Endpoint relativo pasado en query string (?path=/theses/...)
$path = $_GET['path'] ?? '';
if (empty($path)) {
    // Si viene en PATH_INFO
    $path = $_SERVER['PATH_INFO'] ?? '';
}
$path = '/' . ltrim($path, '/');

// Reconstruir querystring excluyendo el parámetro interno 'path'
$params = $_GET;
unset($params['path']);
$qs = http_build_query($params);
$target_url = 'http://127.0.0.1:5000/api' . $path . ($qs !== '' ? ('?' . $qs) : '');

$method = $_SERVER['REQUEST_METHOD'];
$body = file_get_contents('php://input');

$ch = curl_init($target_url);

$headers = [];

// Obtener encabezados HTTP de forma portable (incluso si getallheaders() no está disponible)
if (function_exists('getallheaders')) {
    $incoming = getallheaders();
} else {
    $incoming = [];
    foreach ($_SERVER as $k => $v) {
        if (substr($k, 0, 5) === 'HTTP_') {
            $hname = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($k, 5)))));
            $incoming[$hname] = $v;
        } elseif ($k === 'CONTENT_TYPE') {
            $incoming['Content-Type'] = $v;
        } elseif ($k === 'CONTENT_LENGTH') {
            $incoming['Content-Length'] = $v;
        }
    }
}

// Inyección automática del token de sesión PHP si la petición no trae encabezado Authorization
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
$has_auth = false;
foreach ($incoming as $name => $val) {
    if (strtolower($name) === 'authorization' && !empty(trim($val))) {
        $has_auth = true;
        break;
    }
}
if (!$has_auth && isset($_SESSION['userSession']['token']) && !empty($_SESSION['userSession']['token'])) {
    $incoming['Authorization'] = 'Bearer ' . $_SESSION['userSession']['token'];
}

$is_multipart = !empty($_FILES);
$multipart_fields = [];

if ($is_multipart) {
    $multipart_fields = $_POST;
    foreach ($_FILES as $field_name => $file_info) {
        if (!empty($file_info['tmp_name']) && is_uploaded_file($file_info['tmp_name'])) {
            $multipart_fields[$field_name] = new CURLFile(
                $file_info['tmp_name'],
                $file_info['type'] ?: 'application/octet-stream',
                $file_info['name']
            );
        }
    }
}

$has_content_type = false;
foreach ($incoming as $name => $val) {
    $lower = strtolower($name);
    // Omitir host para no confundir al backend
    if ($lower === 'host' || $lower === 'content-length') {
        continue;
    }
    // Si es multipart, cURL debe generar su propio Content-Type con el boundary correcto
    if ($is_multipart && $lower === 'content-type') {
        continue;
    }
    if ($lower === 'content-type') {
        $has_content_type = true;
    }
    $headers[] = "$name: $val";
}

if (!$is_multipart && !$has_content_type && ($method === 'POST' || $method === 'PUT' || $method === 'PATCH')) {
    $headers[] = 'Content-Type: application/json';
}

$curl_opts = [
    CURLOPT_CUSTOMREQUEST  => $method,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HEADER         => true,
    CURLOPT_HTTPHEADER     => $headers,
    CURLOPT_TIMEOUT        => 120,
];

if ($is_multipart) {
    $curl_opts[CURLOPT_POSTFIELDS] = $multipart_fields;
} elseif ($method !== 'GET' && $method !== 'HEAD' && $body !== '') {
    $curl_opts[CURLOPT_POSTFIELDS] = $body;
}

curl_setopt_array($ch, $curl_opts);

$response = curl_exec($ch);
$http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$header_size = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
$curl_err = curl_error($ch);
curl_close($ch);

$raw_headers = substr($response, 0, $header_size);
$response_body = substr($response, $header_size);

http_response_code($http_code);

// Reenviar encabezados relevantes
$lines = explode("\r\n", $raw_headers);
foreach ($lines as $line) {
    if (stripos($line, 'Content-Type:') === 0 ||
        stripos($line, 'Content-Disposition:') === 0 ||
        stripos($line, 'Cache-Control:') === 0) {
        header($line);
    }
}

echo $response_body;
