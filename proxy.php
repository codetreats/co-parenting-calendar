<?php
ini_set('display_errors', '0');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

function proxyError(int $status, string $message): void
{
    error_log("[betreuung/proxy] HTTP $status: $message");
    http_response_code($status);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

// Exception messages and stack traces can contain private calendar URLs.
set_exception_handler(static function (Throwable $error): void {
    proxyError(500, 'Interner Fehler (' . get_class($error) . ', Zeile ' . $error->getLine() . ').');
});

$file = __DIR__ . '/calendar.json';
if (!is_file($file)) {
    proxyError(500, 'calendar.json fehlt oder ist nicht zugänglich.');
}
$json = @file_get_contents($file);
if ($json === false) {
    proxyError(500, 'PHP kann calendar.json nicht lesen. Dateirechte prüfen.');
}
$config = json_decode($json, true);
if (json_last_error() !== JSON_ERROR_NONE) {
    proxyError(500, 'Ungültige calendar.json: ' . json_last_error_msg());
}
$config = $config['calendar'] ?? null;
if (!is_array($config) || array_keys($config) !== [0,1,2]) {
    proxyError(500, 'calendar.json muss unter "calendar" eine Liste mit genau drei Kalendern enthalten.');
}
foreach ($config as $id => $calendar) {
    foreach (['name', 'color', 'url'] as $field) {
        if (!is_string($calendar[$field] ?? null) || trim($calendar[$field]) === '') {
            proxyError(500, "Kalender id=$id: Feld $field fehlt oder ist kein gültiger Text.");
        }
    }
}

$index = $_GET['id'] ?? null;
if ($index === null) {
    echo json_encode(array_map(fn($c) => ['name'=>$c['name'], 'color'=>$c['color']], $config));
    exit;
}
if (!in_array($index, ['0','1','2'], true)) {
    proxyError(400, 'Ungültige Kalender-ID.');
}
$url = trim($config[$index]['url']);
if (parse_url($url, PHP_URL_HOST) !== 'calendar.google.com'
    || parse_url($url, PHP_URL_SCHEME) !== 'https') {
    proxyError(500, "Kalender id=$index: HTTPS-Adresse auf calendar.google.com erforderlich.");
}
if (!function_exists('curl_init')) {
    proxyError(500, 'Die PHP-Erweiterung cURL fehlt oder ist deaktiviert.');
}
$request = curl_init($url);
curl_setopt_array($request, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 20,
]);
$data = curl_exec($request);
$status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
if ($data === false) {
    proxyError(502, "Kalender id=$index: " . curl_strerror(curl_errno($request)));
}
if ($status !== 200 || !str_starts_with($data, 'BEGIN:VCALENDAR')) {
    proxyError(502, "Kalender id=$index: Google lieferte keinen gültigen ICS-Feed (HTTP $status).");
}
header('Content-Type: text/calendar; charset=utf-8');
echo $data;
