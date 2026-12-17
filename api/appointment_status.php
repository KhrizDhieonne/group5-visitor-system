<?php
// PUBLIC, token-based: lets a visitor re-open their QR / check status on the web form.
// Returns only non-sensitive fields (no ID number or phone).
require_once '../config/database.php';
$token = $_GET['token'] ?? '';
if (!preg_match('/^[a-f0-9]{32}$/', $token)) { http_response_code(400); echo json_encode(["error" => "Invalid QR code format."]); exit(); }

$pdo = (new Database())->getConnection();
$st = $pdo->prepare("SELECT a.host_department, a.purpose, a.scheduled_date, a.status, v.full_name
                     FROM appointments a INNER JOIN visitors v ON v.visitor_id = a.visitor_id
                     WHERE a.qr_token = :t LIMIT 1");
$st->execute([':t' => $token]);
$r = $st->fetch();
if (!$r) { http_response_code(404); echo json_encode(["error" => "No appointment found for that code."]); exit(); }
echo json_encode(["appointment" => $r]);
