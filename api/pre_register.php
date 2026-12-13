<?php
// PUBLIC endpoint for the visitor web form. POST JSON:
// full_name, contact_number, id_type, id_number, vehicle_plate?, host_department, purpose, scheduled_date (Y-m-d H:i)
// -> {qr_token, appointment_id, ...}. Reuses an existing visitor row when the ID number already exists.
require_once '../config/database.php';
require_once 'validate.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(["error" => "Method not allowed"]); exit(); }

$d = getJsonInput();
foreach (['full_name', 'contact_number', 'id_type', 'id_number', 'host_department', 'purpose', 'scheduled_date'] as $f) {
    if (!isset($d[$f]) || trim((string)$d[$f]) === '') { http_response_code(400); echo json_encode(["error" => "Missing required field: $f"]); exit(); }
}
if ($err = validateVisitor($d)) { http_response_code(422); echo json_encode(["error" => $err]); exit(); }

$when = DateTime::createFromFormat('Y-m-d H:i', str_replace('T', ' ', trim($d['scheduled_date'])));
if (!$when) { http_response_code(422); echo json_encode(["error" => "Invalid appointment date/time."]); exit(); }
if ($when < new DateTime('-5 minutes'))  { http_response_code(422); echo json_encode(["error" => "Appointment must be in the future."]); exit(); }
if ($when > new DateTime('+90 days'))    { http_response_code(422); echo json_encode(["error" => "Appointment is too far ahead (max 90 days)."]); exit(); }
$scheduled = $when->format('Y-m-d H:i:s');

$idNo = trim($d['id_number']);
$pdo = (new Database())->getConnection();

try {
    $pdo->beginTransaction();

    // Reuse visitor if this ID number is already known
    $st = $pdo->prepare("SELECT visitor_id FROM visitors WHERE id_number = :n LIMIT 1");
    $st->execute([':n' => $idNo]);
    $visitorId = $st->fetchColumn();

    if (!$visitorId) {
        $pdo->prepare("INSERT INTO visitors (full_name, contact_number, id_type, id_number, vehicle_plate)
                       VALUES (:f,:c,:t,:n,:p)")->execute([
            ':f' => trim($d['full_name']), ':c' => preg_replace('/[\s-]/', '', $d['contact_number']),
            ':t' => $d['id_type'], ':n' => $idNo,
            ':p' => ($p = strtoupper(trim($d['vehicle_plate'] ?? ''))) !== '' ? $p : null,
        ]);
        $visitorId = $pdo->lastInsertId();
    }

    // Duplicate check: same visitor already has an open appointment on that day
    $dup = $pdo->prepare("SELECT 1 FROM appointments
                          WHERE visitor_id = :v AND DATE(scheduled_date) = :day
                            AND status NOT IN ('completed', 'cancelled') LIMIT 1");
    $dup->execute([':v' => $visitorId, ':day' => $when->format('Y-m-d')]);
    if ($dup->fetch()) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(["error" => "You already have an appointment on that date. Use your existing QR code."]);
        exit();
    }

    $token = bin2hex(random_bytes(16));
    $pdo->prepare("INSERT INTO appointments (visitor_id, host_department, purpose, scheduled_date, qr_token)
                   VALUES (:v,:h,:p,:s,:q)")->execute([
        ':v' => $visitorId, ':h' => trim($d['host_department']), ':p' => trim($d['purpose']), ':s' => $scheduled, ':q' => $token,
    ]);
    $apptId = $pdo->lastInsertId();
    $pdo->commit();

    http_response_code(201);
    echo json_encode(["message" => "Appointment booked.", "appointment_id" => (int)$apptId, "qr_token" => $token, "scheduled_date" => $scheduled]);
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    http_response_code(500);
    echo json_encode(["error" => "Booking failed. Please try again."]);
}
