<?php
// api/verify_qr.php
require_once '../config/database.php';

$token = $_GET['token'] ?? '';
if (empty($token)) {
    http_response_code(400);
    echo json_encode(["error" => "QR token is required."]);
    exit();
}

$pdo = (new Database())->getConnection();

$stmt = $pdo->prepare("
    SELECT 
        a.appointment_id, a.host_department, a.purpose, a.scheduled_date, a.status,
        v.visitor_id, v.full_name, v.contact_number, v.id_type, v.id_number, v.vehicle_plate
    FROM appointments a
    INNER JOIN visitors v ON a.visitor_id = v.visitor_id
    WHERE a.qr_token = :token
    LIMIT 1
");
$stmt->execute([':token' => $token]);
$record = $stmt->fetch();

if (!$record) {
    http_response_code(404);
    echo json_encode(["valid" => false, "error" => "Invalid QR code."]);
    exit();
}

echo json_encode([
    "valid" => true,
    "data"  => $record
]);
?>