-- Database structure for the Tricycle & Bukyo Franchise System.
-- Run this once in phpMyAdmin (SQL tab) or with:
--   C:\xampp\mysql\bin\mysql.exe -u root < backend\database\schema.sql
-- It is safe to run again: it only creates what is missing.
-- The database name must match DB_NAME in backend/.env

CREATE DATABASE IF NOT EXISTS tricycle_bukyo;
USE tricycle_bukyo;

-- Accounts for all four roles (admin, sp_personnel, tops_officer, treasury)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  employee_id VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(150) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Login uses the email address. is_active = 0 blocks a deactivated account.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email VARCHAR(150) UNIQUE AFTER employee_id,
  ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1;

-- Logged-in sessions. The browser keeps a random token; only its SHA-256
-- fingerprint is stored here, so a leaked database can't be used to log in.
CREATE TABLE IF NOT EXISTS sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Franchise records managed by SP Personnel (Figure 6: tbl_Records)
CREATE TABLE IF NOT EXISTS franchises (
  id INT AUTO_INCREMENT PRIMARY KEY,
  case_no VARCHAR(50),
  sticker_no VARCHAR(50),
  operator_name VARCHAR(150) NOT NULL,
  new_mtop VARCHAR(50),
  make VARCHAR(80),
  body_number VARCHAR(50),
  mtc_number VARCHAR(50),
  motor_no VARCHAR(80),
  chassis_no VARCHAR(80),
  plate_no VARCHAR(30),
  or_number VARCHAR(50),
  cr_number VARCHAR(50),
  prev_operator_name VARCHAR(150),
  vehicle_status VARCHAR(20) NOT NULL DEFAULT 'Registered',
  prev_motor_no VARCHAR(80),
  prev_chassis_no VARCHAR(80),
  date_processed DATE,
  franchise_date DATE,
  expiration_date DATE,
  zone VARCHAR(30),
  remarks TEXT,
  qr_token CHAR(32) UNIQUE,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  archived_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- If your franchises table already existed, this adds the new columns.
-- qr_token is the secret code inside the franchise's QR code.
ALTER TABLE franchises
  ADD COLUMN IF NOT EXISTS case_no VARCHAR(50) AFTER id,
  ADD COLUMN IF NOT EXISTS qr_token CHAR(32) UNIQUE,
  ADD COLUMN IF NOT EXISTS is_archived TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS archived_at DATETIME NULL,
  ADD COLUMN IF NOT EXISTS created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

-- Edit history: one row for every create, edit, status change and archive
CREATE TABLE IF NOT EXISTS franchise_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_id INT NOT NULL,
  action VARCHAR(30) NOT NULL,
  details TEXT,
  performed_by VARCHAR(120),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (franchise_id),
  FOREIGN KEY (franchise_id) REFERENCES franchises(id) ON DELETE CASCADE
);

-- Every franchise check done by a TOPS Officer in the field
-- (QR scan inside the system, or manual search by plate/body/MTC number)
CREATE TABLE IF NOT EXISTS verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_id INT NULL,
  method VARCHAR(20) NOT NULL,
  query_text VARCHAR(100),
  result VARCHAR(20) NOT NULL,
  officer_name VARCHAR(120),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (franchise_id),
  INDEX (created_at),
  FOREIGN KEY (franchise_id) REFERENCES franchises(id) ON DELETE SET NULL
);

-- Violation reports submitted by TOPS Officers (Figure 6: tbl_violationreports).
-- SP Personnel filter and review these; Treasury assesses them.
CREATE TABLE IF NOT EXISTS violation_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_id INT NULL,
  plate_no VARCHAR(30),
  body_number VARCHAR(50),
  mtc_number VARCHAR(50),
  violation VARCHAR(150) NOT NULL,
  notes TEXT,
  photo_path VARCHAR(255),
  latitude DECIMAL(10, 7),
  longitude DECIMAL(10, 7),
  location_text VARCHAR(255),
  occurred_at DATETIME NOT NULL,
  officer_id INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Submitted',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (franchise_id),
  INDEX (occurred_at),
  FOREIGN KEY (franchise_id) REFERENCES franchises(id) ON DELETE SET NULL,
  FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Payment state of a violation, set by Treasury during Payment Settlement.
-- Unpaid -> Partially Paid -> Paid. Shown on the System Administrator dashboard.
ALTER TABLE violation_reports
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'Unpaid' AFTER status;

-- Office the account belongs to, shown in User Management.
-- Empty = taken from the role (see backend/routes/users.js).
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS department VARCHAR(80) NULL AFTER role;
