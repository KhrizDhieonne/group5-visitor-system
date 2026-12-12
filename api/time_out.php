<?php
require_once '../config/database.php';

$data = getJsonInput();
if(empty($data['log_id'])){
    http_response_code(400);
    echo json_encode(["error" => "log_id is required"]);
    exit();
}

$pdo = (new Database())->getConnection();

try{
    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
    SELECT pass_id, appointment_id, time_out
    FROM entry_exit_logs
    WHERE log_id = :log_id FOR UPDATE
    ");
    $stmt->execute([':log_id' => $data['log_id']]);
    $log = $stmt->fetch();

    if(!$log){
        $pdo->rollback();
        http_response_code(404);
        echo json_encode(["error" => "Log record not found"]);
        exit();
    }
    if($log['time_out'] !== null){
        $pdo->rollback();
        http_response_code(409);
        echo json_encode(["error" => "Visitor has already timed out"]);
        exit();
    }

    $passReturned = isset($data['pass_returned']) ? (int)$data['pass_returned'] : 1;

    $stmt = $pdo->prepare("
    UPDATE entry_exit_logs
    SET time_out = NOW(), pass_returned = :pass_returned
    WHERE log_id = :log_id
    ");
    $stmt->execute([
        ':pass_returned' => $passReturned,
        ':log_id' => $data['log_id']
    ]);

    if($log['pass_id']){
        $newStatus = $passReturned ? 'available' : 'lost';
        $stmt = $pdo->prepare("UPDATE temporary_ids SET status = :status WHERE pass_id = :pass_id");
        $stmt->execute([':status' => $newStatus, ':pass_id' => $log['pass_id']]);
    }

    if($log['appointment_id']){
        $stmt = $pdo->prepare("UPDATE appointments SET status = 'completed' WHERE appointment_id = :id");
        $stmt->execute([':id' => $log['appointment_id']]);
    }

    $pdo->commit();

    echo json_encode(["message" => "Time-out recorded successfully"]);

}catch(Exception $e){
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(["error" => "Time-out failed: " . $e->getMessage()]);
}
?>