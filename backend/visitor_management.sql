-- backend/visitor_management.sql
-- Import in phpMyAdmin: Import tab -> Choose File -> Go
CREATE DATABASE IF NOT EXISTS visitor_management CHARACTER SET utf8mb4;
USE visitor_management;

CREATE TABLE IF NOT EXISTS visitors (
  visitor_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  contact_number VARCHAR(20) NOT NULL,
  id_type VARCHAR(30) NOT NULL,
  id_number VARCHAR(30) NOT NULL,
  vehicle_plate VARCHAR(10) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS appointments (
  appointment_id INT AUTO_INCREMENT PRIMARY KEY,
  visitor_id INT NOT NULL,
  host_department VARCHAR(100) NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  scheduled_date DATETIME NOT NULL,
  qr_token VARCHAR(64) NOT NULL UNIQUE,
  status ENUM('scheduled','checked_in','completed','cancelled') DEFAULT 'scheduled',
  FOREIGN KEY (visitor_id) REFERENCES visitors(visitor_id)
);

CREATE TABLE IF NOT EXISTS temporary_ids (
  pass_id INT AUTO_INCREMENT PRIMARY KEY,
  pass_code VARCHAR(20) NOT NULL UNIQUE,
  status ENUM('available','issued','lost') DEFAULT 'available'
);

CREATE TABLE IF NOT EXISTS guards (
  guard_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS entry_exit_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  visitor_id INT NOT NULL,
  appointment_id INT NULL,
  pass_id INT NULL,
  processed_by_guard_id INT NOT NULL,
  registration_type ENUM('qr_pre_reg','walk_in') DEFAULT 'qr_pre_reg',
  personal_id_surrendered TINYINT DEFAULT 1,
  time_in DATETIME DEFAULT CURRENT_TIMESTAMP,
  time_out DATETIME NULL,
  pass_returned TINYINT NULL,
  FOREIGN KEY (visitor_id) REFERENCES visitors(visitor_id),
  FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id),
  FOREIGN KEY (pass_id) REFERENCES temporary_ids(pass_id),
  FOREIGN KEY (processed_by_guard_id) REFERENCES guards(guard_id)
);

INSERT IGNORE INTO temporary_ids (pass_code) VALUES
('P-001'),('P-002'),('P-003'),('P-004'),('P-005'),('P-006'),('P-007'),('P-008'),('P-009'),('P-010');

INSERT INTO guards (guard_id, full_name) VALUES (1, 'Guard One')
ON DUPLICATE KEY UPDATE full_name = full_name;