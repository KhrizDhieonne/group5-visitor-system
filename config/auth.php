<?php
// config/auth.php - tiny JWT (HS256) + role checks. No Composer needed.
require_once __DIR__ . '/database.php';

// Put a long random string in config/auth_secret.php (see auth_secret.sample.php).
if (file_exists(__DIR__ . '/auth_secret.php')) require_once __DIR__ . '/auth_secret.php';
if (!defined('JWT_SECRET')) define('JWT_SECRET', getenv('JWT_SECRET') ?: 'CHANGE-ME-dev-only-secret');
const TOKEN_TTL = 8 * 3600; // 8 hours = one guard shift

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64u_dec(string $s): string { return base64_decode(strtr($s, '-_', '+/')); }

function jsonError(int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(["error" => $msg]);
    exit();
}

function issueToken(array $user): string {
    $h = b64u(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $p = b64u(json_encode([
        'sub'  => (int)$user['user_id'],
        'name' => $user['full_name'],
        'role' => $user['role'],
        'iat'  => time(),
        'exp'  => time() + TOKEN_TTL,
    ]));
    return "$h.$p." . b64u(hash_hmac('sha256', "$h.$p", JWT_SECRET, true));
}

function bearerToken(): ?string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
    if (!$h && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) if (strtolower($k) === 'authorization') $h = $v;
    }
    return ($h && preg_match('/^Bearer\s+(\S+)$/i', $h, $m)) ? $m[1] : null;
}

/** Verifies the token and (optionally) the role. Returns ['user_id','name','role'] or ends with 401/403. */
function requireAuth(array $roles = []): array {
    $t = bearerToken();
    if (!$t) jsonError(401, "Login required.");
    $parts = explode('.', $t);
    if (count($parts) !== 3) jsonError(401, "Invalid token.");
    [$h, $p, $s] = $parts;
    if (!hash_equals(b64u(hash_hmac('sha256', "$h.$p", JWT_SECRET, true)), $s)) jsonError(401, "Invalid token.");
    $c = json_decode(b64u_dec($p), true);
    if (!is_array($c) || ($c['exp'] ?? 0) < time()) jsonError(401, "Session expired. Please log in again.");

    // Re-check the account so a deactivated guard is locked out immediately.
    $pdo = (new Database())->getConnection();
    $st = $pdo->prepare("SELECT user_id, full_name, role, is_active FROM users WHERE user_id = :id");
    $st->execute([':id' => $c['sub']]);
    $u = $st->fetch();
    if (!$u || !$u['is_active']) jsonError(401, "Account disabled.");

    if ($roles && !in_array($u['role'], $roles, true)) jsonError(403, "You do not have permission for this action.");
    return ['user_id' => (int)$u['user_id'], 'name' => $u['full_name'], 'role' => $u['role']];
}
