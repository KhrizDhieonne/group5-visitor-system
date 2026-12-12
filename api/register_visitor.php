<?php
// api/register_visitor.php
require_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit();
}

$data = getJsonInput();
$required = ['full_name', 'contact_number', 'id_type', 'id_number', 'host_department', 'purpose'];
foreach ($required as $field) {
    if (empty($data[$field])) {
        http_response_code(400);
        echo json_encode(["error" => "Missing required field: $field"]);
        exit();
    }
}

require_once 'validate.php';
if ($err = validateVisitor($data)) {
    http_response_code(422);
    echo json_encode(["error" => $err]);
    exit();
}

$pdo = (new Database())->getConnection();

try {
    $pdo->beginTransaction();

    // 1. Insert Visitor
    $stmt = $pdo->prepare("
        INSERT INTO visitors (full_name, contact_number, id_type, id_number, vehicle_plate)
        VALUES (:full_name, :contact_number, :id_type, :id_number, :vehicle_plate)
    ");
    $stmt->execute([
        ':full_name'      => $data['full_name'],
        ':contact_number' => $data['contact_number'],
        ':id_type'        => $data['id_type'],
        ':id_number'      => $data['id_number'],
        ':vehicle_plate'  => $data['vehicle_plate'] ?? null
    ]);
    $visitorId = $pdo->lastInsertId();

    // 2. Generate secure QR token & insert Appointment
    $qrToken = bin2hex(random_bytes(16));
    $scheduledDate = $data['scheduled_date'] ?? date('Y-m-d H:i:s');

    $stmt = $pdo->prepare("
        INSERT INTO appointments (visitor_id, host_department, purpose, scheduled_date, qr_token)
        VALUES (:visitor_id, :host_department, :purpose, :scheduled_date, :qr_token)
    ");
    $stmt->execute([
        ':visitor_id'      => $visitorId,
        ':host_department' => $data['host_department'],
        ':purpose'         => $data['purpose'],
        ':scheduled_date'  => $scheduledDate,
        ':qr_token'        => $qrToken
    ]);
    $appointmentId = $pdo->lastInsertId();

    $pdo->commit();

    http_response_code(201);
    echo json_encode([
        "message"        => "Visitor registered successfully.",
        "visitor_id"     => (int)$visitorId,
        "appointment_id" => (int)$appointmentId,
        "qr_token"       => $qrToken
    ]);
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(["error" => "Registration failed: " . $e->getMessage()]);
}
?>