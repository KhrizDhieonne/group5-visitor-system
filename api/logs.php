<?php
require_once '../config/database.php';
$pdo = (new Database())->getConnection();
$stmt = $pdo->query("
    SELECT l.log_id, l.visitor_id, l.appointment_id, l.pass_id, t.pass_code,
           v.full_name, v.contact_number, v.id_type, v.id_number, v.vehicle_plate,
           a.host_department, a.purpose, l.registration_type,
           l.time_in, l.time_out, l.pass_returned, l.personal_id_surrendered
    FROM entry_exit_logs l
    INNER JOIN visitors v ON l.visitor_id = v.visitor_id
    LEFT JOIN appointments a ON l.appointment_id = a.appointment_id
    LEFT JOIN temporary_ids t ON l.pass_id = t.pass_id
    ORDER BY l.time_in DESC
");
echo json_encode(["logs" => $stmt->fetchAll()]);