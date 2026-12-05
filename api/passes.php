<?php
// api/passes.php
require_once '../config/database.php';

$pdo = (new Database())->getConnection();
$status = $_GET['status'] ?? null;

if ($status && in_array($status, ['available', 'issued', 'lost'], true)) {
    $stmt = $pdo->prepare("SELECT * FROM temporary_ids WHERE status = :status ORDER BY pass_code ASC");
    $stmt->execute([':status' => $status]);
} else {
    $stmt = $pdo->query("SELECT * FROM temporary_ids ORDER BY pass_code ASC");
}

echo json_encode(["passes" => $stmt->fetchAll()]);
?>