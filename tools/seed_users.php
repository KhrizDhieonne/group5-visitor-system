<?php
// Run from the project root:  php tools/seed_users.php
// Creates one admin and one guard so you can log in. CHANGE THESE PASSWORDS after the demo.
require_once __DIR__ . '/../config/database.php';
$pdo = (new Database())->getConnection();
$seed = [
  ['admin', 'Admin#12345', 'Security Admin', 'admin'],
  ['guard1', 'Guard#12345', 'Guard One', 'guard'],
];
$ins = $pdo->prepare("INSERT IGNORE INTO users (username, password_hash, full_name, role) VALUES (?,?,?,?)");
foreach ($seed as [$u, $p, $n, $r]) { $ins->execute([$u, password_hash($p, PASSWORD_DEFAULT), $n, $r]); echo "seeded $u\n"; }
