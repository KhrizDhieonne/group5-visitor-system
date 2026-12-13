-- Run once in phpMyAdmin (database: visitor_management).
-- If Kirsten's users/guards table already exists, DO NOT run the CREATE;
-- just make sure it has these columns (or edit the column names in api/login.php).
CREATE TABLE IF NOT EXISTS users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  role          ENUM('admin','guard') NOT NULL DEFAULT 'guard',
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Then create the first accounts with:  php tools/seed_users.php
