<?php
// Security Admin only. POST {username, password, full_name, role: 'guard'|'admin'}
require_once '../config/auth.php';
requireAuth(['admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError(405, "Method not allowed");
$d = getJsonInput();
$username = trim($d['username'] ?? '');
$full     = trim($d['full_name'] ?? '');
$role     = $d['role'] ?? 'guard';
$pass     = (string)($d['password'] ?? '');

if (!preg_match('/^[A-Za-z0-9_.-]{3,50}$/', $username)) jsonError(422, "Username must be 3-50 letters, digits, dot, dash or underscore.");
if (!preg_match("/^[A-Za-z .,'-]{2,100}$/", $full))     jsonError(422, "Full name must be letters only, 2-100 characters.");
if (!in_array($role, ['guard', 'admin'], true))         jsonError(422, "Role must be guard or admin.");
if (strlen($pass) < 8)                                  jsonError(422, "Password must be at least 8 characters.");

$pdo = (new Database())->getConnection();
$chk = $pdo->prepare("SELECT 1 FROM users WHERE username = :u");
$chk->execute([':u' => $username]);
if ($chk->fetch()) jsonError(409, "Username already exists.");

$pdo->prepare("INSERT INTO users (username, password_hash, full_name, role) VALUES (:u,:h,:f,:r)")
    ->execute([':u' => $username, ':h' => password_hash($pass, PASSWORD_DEFAULT), ':f' => $full, ':r' => $role]);

http_response_code(201);
echo json_encode(["message" => "User created.", "user_id" => (int)$pdo->lastInsertId()]);
