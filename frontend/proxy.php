<?php
/**
 * proxy.php — Reenvío transparente de peticiones AJAX hacia la API Flask.
 * -----------------------------------------------------------------------
 * Permite que el frontend servido por Apache/XAMPP consuma la API Flask
 * por el mismo origen/puerto, evitando CORS, firewall y exposición del puerto 5000.
 */
require_once __DIR__ . '/includes/app_config.php';

set_time_limit(120);

$path = $_GET['path'] ?? '';
if ($path === '') {
    $path = $_SERVER['PATH_INFO'] ?? '';
}
$path = '/' . ltrim((string) $path, '/');

// ── Allowlist de rutas: únicamente la API pública del backend ───────────────
if (strpos($path, '..') !== false || strpos($path, '\\') !== false
    || preg_match('/%2e|%5c|%00|[\x00-\x1f]/i', $path) || strpos($path, '/api/') !== 0) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'error' => 'Ruta no permitida. Solo se pueden invocar endpoints /api/*.',
        'code'  => 'forbidden_path',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// ── Protección CSRF: validar Origin/Referer contra el host de la petición ───
$origin_check = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// Las peticiones con efectos secundarios deben aportar Origin o Referer:
// sin ella la comprobación se omitiría (fail-open) y el proxy quedaría
// abierto a CSRF desde cualquier sitio.
if ($origin_check === '' && !in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'error' => 'Se requiere Origin o Referer para esta petición.',
        'code'  => 'missing_origin',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
if ($origin_check !== '') {
    $origin_host = parse_url($origin_check, PHP_URL_HOST);
    $origin_scheme = strtolower((string) parse_url($origin_check, PHP_URL_SCHEME));
    $origin_port = parse_url($origin_check, PHP_URL_PORT);
    $origin_port = $origin_port ?: ($origin_scheme === 'https' ? 443 : 80);

    $host_header = (string)($_SERVER['HTTP_HOST'] ?? 'localhost');
    $request_host = parse_url('http://' . $host_header, PHP_URL_HOST);
    $request_scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $request_port = parse_url('http://' . $host_header, PHP_URL_PORT);
    $request_port = $request_port ?: ($request_scheme === 'https' ? 443 : 80);

    if (!$origin_host || !$request_host
        || strcasecmp($origin_host, $request_host) !== 0
        || (int)$origin_port !== (int)$request_port) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode([
            'error' => 'Origen de la petición no permitido.',
            'code'  => 'forbidden_origin',
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: no-store');
}

$params = $_GET;
unset($params['path']);
$qs = http_build_query($params);
$target_url = backend_api_url($path) . ($qs !== '' ? ('?' . $qs) : '');

$body = file_get_contents('php://input');

if (function_exists('getallheaders')) {
    $incoming = getallheaders();
} else {
    $incoming = [];
    foreach ($_SERVER as $k => $v) {
        if (strpos($k, 'HTTP_') === 0) {
            $hname = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($k, 5)))));
            $incoming[$hname] = $v;
        } elseif ($k === 'CONTENT_TYPE') {
            $incoming['Content-Type'] = $v;
        } elseif ($k === 'CONTENT_LENGTH') {
            $incoming['Content-Length'] = $v;
        }
    }
}

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// El cliente JS envía siempre el JWT en la cabecera Authorization (obtenido
// bajo demanda desde api_token.php). El proxy NO inyecta tokens desde la
// sesión PHP: hacerlo permitiría reutilizar la cookie para peticiones CSRF.
// La cabecera recibida se reenvía tal cual en el bucle de $headers.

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

$headers = [];
$has_content_type = false;
foreach ($incoming as $name => $val) {
    $lower = strtolower((string) $name);
    if ($lower === 'host' || $lower === 'content-length' || $lower === 'connection' || $lower === 'transfer-encoding') {
        continue;
    }
    if ($is_multipart && $lower === 'content-type') {
        continue;
    }
    if ($lower === 'content-type') {
        $has_content_type = true;
    }
    $headers[] = $name . ': ' . $val;
}

if (!$is_multipart && !$has_content_type && in_array($method, ['POST', 'PUT', 'PATCH'], true)) {
    $headers[] = 'Content-Type: application/json';
}

$ch = curl_init($target_url);
$curl_opts = [
    CURLOPT_CUSTOMREQUEST  => $method,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HEADER         => true,
    CURLOPT_HTTPHEADER     => $headers,
    CURLOPT_TIMEOUT        => 120,
    CURLOPT_CONNECTTIMEOUT => 5,
];
if ($is_multipart) {
    $curl_opts[CURLOPT_POSTFIELDS] = $multipart_fields;
} elseif (!in_array($method, ['GET', 'HEAD'], true) && $body !== '') {
    $curl_opts[CURLOPT_POSTFIELDS] = $body;
}
curl_setopt_array($ch, $curl_opts);

$response = curl_exec($ch);
$curl_errno = curl_errno($ch);
$curl_err = curl_error($ch);
$http_code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$header_size = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
curl_close($ch);

if ($response === false || $curl_errno !== 0) {
    http_response_code(502);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'error' => 'No se pudo comunicar con el backend.',
        'code' => 'bad_gateway',
        'details' => $curl_err ?: 'Error desconocido de conexión',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$raw_headers = substr($response, 0, $header_size);
$response_body = substr($response, $header_size);

http_response_code($http_code > 0 ? $http_code : 502);

$allowed = ['content-type', 'content-disposition', 'cache-control', 'pragma', 'expires'];
$lines = preg_split("/\r\n|\n|\r/", (string) $raw_headers);

// Redireccionamientos del backend (p. ej. /api/theses → /api/theses/):
// el Location original apunta al puerto/host de Flask, inalcanzable desde el
// navegador. Se reescribe para que el cliente siga la redirección por este
// mismo proxy, en lugar de recibir un 308 sin Location utilizable.
if ($http_code >= 300 && $http_code < 400) {
    $redirect_to = null;
    foreach ($lines as $line) {
        if (preg_match('/^\s*Location\s*:\s*(.+)$/i', $line, $matches)) {
            $redirect_to = trim($matches[1]);
            break;
        }
    }
    if ($redirect_to) {
        $loc_path  = (string) parse_url($redirect_to, PHP_URL_PATH);
        $loc_query = parse_url($redirect_to, PHP_URL_QUERY);
        if (strpos($loc_path, '/api/') === 0) {
            $self_path   = strtok((string)($_SERVER['REQUEST_URI'] ?? ''), '?') ?: '/proxy.php';
            $new_target  = $self_path . '?path=' . rawurlencode($loc_path)
                         . ($loc_query ? '&' . $loc_query : '');
            header('Location: ' . $new_target, true, $http_code);
            exit;
        }
    }
}

foreach ($lines as $line) {
    if (strpos($line, ':') === false) {
        continue;
    }
    [$name, $value] = explode(':', $line, 2);
    $lower = strtolower(trim($name));
    if (in_array($lower, $allowed, true)) {
        header(trim($name) . ': ' . trim($value), false);
    }
}

echo $response_body;
