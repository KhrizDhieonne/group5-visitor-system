<?php
// POST {username, password} -> {token, user:{user_id,full_name,role}, expires_in}
// Same endpoint for web and the Expo app.
require_once '../config/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError(405, "Method not allowed");

$d = getJsonInput();
$username = trim($d['username'] ?? '');
$password = (string)($d['password'] ?? '');
if ($username === '' || $password === '') jsonError(400, "Username and password are required.");

$pdo = (new Database())->getConnection();
$st = $pdo->prepare("SELECT user_id, username, password_hash, full_name, role, is_active FROM users WHERE username = :u");
$st->execute([':u' => $username]);
$u = $st->fetch();

// Same message for unknown user / wrong password / disabled, and a short delay on failure.
if (!$u || !$u['is_active'] || !password_verify($password, $u['password_hash'])) {
    usleep(400000);
    jsonError(401, "Incorrect username or password.");
}

echo json_encode([
    "token"      => issueToken($u),
    "expires_in" => TOKEN_TTL,
    "user"       => ["user_id" => (int)$u['user_id'], "full_name" => $u['full_name'], "role" => $u['role']],
]);
