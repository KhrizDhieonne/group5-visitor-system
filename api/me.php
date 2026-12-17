<?php
// GET with Bearer token -> current user. Clients call this to check a saved token is still valid.
require_once '../config/auth.php';
echo json_encode(["user" => requireAuth()]);
