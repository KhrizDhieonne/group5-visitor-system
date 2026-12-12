<?php
// api/time_in.php
require_once '../config/database.php';

$data = getJsonInput();
if (empty($data['visitor_id']) || empty($data['pass_id']) || empty($data['guard_id'])) {
    http_response_code(400);
    echo json_encode(["error" => "visitor_id, pass_id, and guard_id are required."]);
    exit();
}

$pdo = (new Database())->getConnection();

$dup = $pdo->prepare("
    SELECT 1 FROM entry_exit_logs l
    INNER JOIN visitors v ON v.visitor_id = l.visitor_id
    WHERE l.time_out IS NULL
      AND v.id_number = (SELECT id_number FROM visitors WHERE visitor_id = :vid)
      AND l.visitor_id <> :vid2
    LIMIT 1
");
$dup->execute([':vid' => $data['visitor_id'], ':vid2' => $data['visitor_id']]);
if ($dup->fetch()) {
    http_response_code(409);
    echo json_encode(["error" => "Duplicate: this ID is already checked in."]);
    exit();
}

try {
    $pdo->beginTransaction();

    // 1. Verify pass is available (lock row to prevent double-issuance)
    $stmt = $pdo->prepare("SELECT status FROM temporary_ids WHERE pass_id = :pass_id FOR UPDATE");
    $stmt->execute([':pass_id' => $data['pass_id']]);
    $pass = $stmt->fetch();

    if (!$pass || $pass['status'] !== 'available') {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(["error" => "Temporary pass is not available."]);
        exit();
    }

    // 2. Create entry log
    $stmt = $pdo->prepare("
        INSERT INTO entry_exit_logs 
            (visitor_id, appointment_id, pass_id, processed_by_guard_id, registration_type, personal_id_surrendered)
        VALUES 
            (:visitor_id, :appointment_id, :pass_id, :guard_id, :reg_type, :id_surrendered)
    ");
    $stmt->execute([
        ':visitor_id'     => $data['visitor_id'],
        ':appointment_id' => $data['appointment_id'] ?? null,
        ':pass_id'        => $data['pass_id'],
        ':guard_id'       => $data['guard_id'],
        ':reg_type'       => $data['registration_type'] ?? 'qr_pre_reg',
        ':id_surrendered' => isset($data['personal_id_surrendered']) ? (int)$data['personal_id_surrendered'] : 1
    ]);
    $logId = $pdo->lastInsertId();

    // 3. Mark temporary pass as issued
    $stmt = $pdo->prepare("UPDATE temporary_ids SET status = 'issued' WHERE pass_id = :pass_id");
    $stmt->execute([':pass_id' => $data['pass_id']]);

    // 4. Update appointment status if applicable
    if (!empty($data['appointment_id'])) {
        $stmt = $pdo->prepare("UPDATE appointments SET status = 'checked_in' WHERE appointment_id = :id");
        $stmt->execute([':id' => $data['appointment_id']]);
    }

    $pdo->commit();

    http_response_code(201);
    echo json_encode([
        "message" => "Time-in recorded and pass issued.",
        "log_id"  => (int)$logId
    ]);
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(["error" => "Time-in failed: " . $e->getMessage()]);
}
?>