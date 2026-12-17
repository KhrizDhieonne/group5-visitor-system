<?php
// Copy to auth_secret.php and replace. auth_secret.php is git-ignored.
// Generate one with:  php -r "echo bin2hex(random_bytes(32));"
define('JWT_SECRET', 'put-64-random-hex-chars-here');
