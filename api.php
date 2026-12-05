<?php
/**
 * api.php — Sinkronisasi Rekap Lintas Perangkat
 * Belajar TKA SDN 1 Petuguran (v4)
 *
 * Cara kerja:
 * - GET  : kirim balik isi data_tka.json (rekap gabungan di server).
 * - POST : gabungkan data yang dikirim aplikasi dengan data yang sudah ada di server,
 *          lalu simpan hasil gabungannya ke data_tka.json.
 * - Rekap digabung dengan mengambil versi terbaru tiap siswa (key) dan log unik,
 *          sehingga siswa dari browser/laptop/HP berbeda semuanya terdata.
 *
 * Syarat hosting: mendukung PHP dengan izin tulis di folder aplikasi
 * (biasanya otomatis di hosting umum; folder bisa di-chmod 755/775 bila perlu).
 * Jika hosting tidak mendukung PHP, aplikasi otomatis kembali ke penyimpanan
 * lokal (localStorage) per perangkat — tidak ada yang rusak.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

define('DB_FILE', __DIR__ . '/data_tka.json');

function read_db() {
  if (!file_exists(DB_FILE)) return array('loginLogs' => array(), 'studentRecords' => array());
  $raw = @file_get_contents(DB_FILE);
  if ($raw === false) return array('loginLogs' => array(), 'studentRecords' => array());
  $parsed = json_decode($raw, true);
  if (!is_array($parsed)) return array('loginLogs' => array(), 'studentRecords' => array());
  return array(
    'loginLogs' => isset($parsed['loginLogs']) && is_array($parsed['loginLogs']) ? $parsed['loginLogs'] : array(),
    'studentRecords' => isset($parsed['studentRecords']) && is_array($parsed['studentRecords']) ? $parsed['studentRecords'] : array(),
  );
}

function write_db($db) {
  $json = json_encode($db, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
  if ($json === false) return false;
  return @file_put_contents(DB_FILE, $json, LOCK_EX) !== false;
}

/* Versi "terbaru" siswa: bandingkan updatedAt (string tanggal id-ID) & fallback urutan data */
function newer_rec($a, $b) {
  $ta = isset($a['updatedAt']) ? $a['updatedAt'] : '';
  $tb = isset($b['updatedAt']) ? $b['updatedAt'] : '';
  if ($ta === $tb) return $a; // sama-sama baru: ambil yang pertama
  return ($ta > $tb) ? $a : $b; // string "dd/mm/yy hh.mm" cukup untuk pembanding versi
}

function merge_db($local, $remote) {
  $byKey = array();
  foreach ($remote['studentRecords'] as $r) {
    $k = isset($r['key']) ? $r['key'] : (isset($r['name']) ? $r['name'] : uniqid('k'));
    $byKey[$k] = $r;
  }
  foreach ($local['studentRecords'] as $r) {
    $k = isset($r['key']) ? $r['key'] : (isset($r['name']) ? $r['name'] : uniqid('k'));
    if (isset($byKey[$k])) $byKey[$k] = newer_rec($r, $byKey[$k]);
    else $byKey[$k] = $r;
  }
  $logMap = array();
  foreach ($remote['loginLogs'] as $l) {
    $id = isset($l['id']) ? $l['id'] : (isset($l['timestamp']) ? $l['timestamp'] . '|' . (isset($l['name']) ? $l['name'] : '') : uniqid('l'));
    $logMap[$id] = $l;
  }
  foreach ($local['loginLogs'] as $l) {
    $id = isset($l['id']) ? $l['id'] : (isset($l['timestamp']) ? $l['timestamp'] . '|' . (isset($l['name']) ? $l['name'] : '') : uniqid('l'));
    $logMap[$id] = $l;
  }
  $logs = array_values($logMap);
  usort($logs, function ($x, $y) {
    $tx = isset($x['timestamp']) ? $x['timestamp'] : '';
    $ty = isset($y['timestamp']) ? $y['timestamp'] : '';
    return strcmp($ty, $tx); // terbaru dulu
  });
  return array(
    'loginLogs' => array_slice($logs, 0, 500),
    'studentRecords' => array_values($byKey),
  );
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
  echo json_encode(read_db(), JSON_UNESCAPED_UNICODE);
  exit;
}

if ($method === 'POST') {
  $body = file_get_contents('php://input');
  $incoming = json_decode($body, true);
  if (!is_array($incoming)) {
    http_response_code(400);
    echo json_encode(array('ok' => false, 'error' => 'JSON tidak valid'));
    exit;
  }
  $local = array(
    'loginLogs' => isset($incoming['loginLogs']) && is_array($incoming['loginLogs']) ? $incoming['loginLogs'] : array(),
    'studentRecords' => isset($incoming['studentRecords']) && is_array($incoming['studentRecords']) ? $incoming['studentRecords'] : array(),
  );
  $merged = merge_db($local, read_db());
  $ok = write_db($merged);
  if (!$ok) {
    http_response_code(500);
    echo json_encode(array('ok' => false, 'error' => 'Tidak dapat menulis data_tka.json (cek izin folder)'));
    exit;
  }
  echo json_encode(array('ok' => true, 'db' => $merged), JSON_UNESCAPED_UNICODE);
  exit;
}

http_response_code(405);
echo json_encode(array('ok' => false, 'error' => 'Metode tidak didukung'));
