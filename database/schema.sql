-- ============================================================================
-- SEU Campus Food Delivery Platform — MySQL Database Schema
-- Matches UML Project Report (Section 4.3 & Figure 7) without 2nd choice
-- ============================================================================

CREATE DATABASE IF NOT EXISTS seu_campus_delivery
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE seu_campus_delivery;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS sys_audit_log;
DROP TABLE IF EXISTS sys_dispute;
DROP TABLE IF EXISTS sys_chat_message;
DROP TABLE IF EXISTS sys_chat_session;
DROP TABLE IF EXISTS sys_delivery_proof;
DROP TABLE IF EXISTS sys_escrow_transaction;
DROP TABLE IF EXISTS sys_order_item;
DROP TABLE IF EXISTS sys_order;
DROP TABLE IF EXISTS sys_campus_location;
DROP TABLE IF EXISTS sys_menu_item;
DROP TABLE IF EXISTS sys_stall;
DROP TABLE IF EXISTS sys_canteen;
DROP TABLE IF EXISTS sys_campus_user;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Campus Users (OrderingStudent, DeliveringStudent, PlatformAdmin)
CREATE TABLE sys_campus_user (
  user_id VARCHAR(36) PRIMARY KEY,
  seu_id VARCHAR(20) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  real_name VARCHAR(64) NOT NULL,
  pseudonym VARCHAR(64) NOT NULL,
  role ENUM('ORDERING_STUDENT', 'RUNNER', 'ADMIN') NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  balance DECIMAL(10, 2) NOT NULL DEFAULT 100.00,
  default_drop_off_pref VARCHAR(32) NOT NULL DEFAULT 'Lobby Shelf',
  runner_rating DECIMAL(3, 2) NOT NULL DEFAULT 5.00,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Campus Canteens
CREATE TABLE sys_canteen (
  canteen_id VARCHAR(36) PRIMARY KEY,
  canteen_name VARCHAR(80) NOT NULL,
  canteen_location VARCHAR(120) NOT NULL,
  campus_area VARCHAR(64) NOT NULL,
  coord_x INT NOT NULL,
  coord_y INT NOT NULL
) ENGINE=InnoDB;

-- 3. Canteen Stalls
CREATE TABLE sys_stall (
  stall_id VARCHAR(36) PRIMARY KEY,
  canteen_id VARCHAR(36) NOT NULL,
  stall_name VARCHAR(80) NOT NULL,
  cuisine_tag VARCHAR(64) NOT NULL,
  avg_waiting_time INT NOT NULL DEFAULT 8,
  rating DECIMAL(3, 2) NOT NULL DEFAULT 4.80,
  monthly_orders INT NOT NULL DEFAULT 220,
  open_hours VARCHAR(40) NOT NULL DEFAULT '07:00 – 21:00',
  image_key VARCHAR(40) NOT NULL DEFAULT 'duck-rice',
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_stall_canteen FOREIGN KEY (canteen_id) REFERENCES sys_canteen(canteen_id)
) ENGINE=InnoDB;

-- 4. Stall Menu Items
CREATE TABLE sys_menu_item (
  item_id VARCHAR(36) PRIMARY KEY,
  stall_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(200) NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'Mains',
  badge VARCHAR(32) NULL,
  image_key VARCHAR(40) NOT NULL DEFAULT 'duck-rice',
  price DECIMAL(8, 2) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_menu_stall FOREIGN KEY (stall_id) REFERENCES sys_stall(stall_id)
) ENGINE=InnoDB;

-- 5. Campus Dorm Locations (CampusLocation)
CREATE TABLE sys_campus_location (
  location_id VARCHAR(36) PRIMARY KEY,
  campus_area VARCHAR(64) NOT NULL,
  dorm_cluster VARCHAR(64) NOT NULL,
  building_number INT NOT NULL,
  room_number INT NOT NULL
) ENGINE=InnoDB;

-- 6. Orders (Order entity)
CREATE TABLE sys_order (
  order_id VARCHAR(36) PRIMARY KEY,
  student_id VARCHAR(36) NOT NULL,
  runner_id VARCHAR(36) NULL,
  stall_id VARCHAR(36) NOT NULL,
  location_id VARCHAR(36) NOT NULL,
  status VARCHAR(36) NOT NULL,
  drop_off_preference VARCHAR(32) NOT NULL,
  delivery_note VARCHAR(200) NULL,
  sold_out_strategy VARCHAR(32) NOT NULL,
  estimated_delivery_minutes INT NOT NULL DEFAULT 15,
  total_food_cost DECIMAL(8, 2) NOT NULL,
  delivery_fee DECIMAL(8, 2) NOT NULL,
  timer_type VARCHAR(24) NULL,
  timer_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_student FOREIGN KEY (student_id) REFERENCES sys_campus_user(user_id),
  CONSTRAINT fk_order_runner FOREIGN KEY (runner_id) REFERENCES sys_campus_user(user_id),
  CONSTRAINT fk_order_stall FOREIGN KEY (stall_id) REFERENCES sys_stall(stall_id),
  CONSTRAINT fk_order_location FOREIGN KEY (location_id) REFERENCES sys_campus_location(location_id)
) ENGINE=InnoDB;

-- 7. Order Items (OrderItem entity — no secondChoice per user instruction)
CREATE TABLE sys_order_item (
  order_item_id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL,
  primary_item_id VARCHAR(36) NOT NULL,
  item_name VARCHAR(100) NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(8, 2) NOT NULL,
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES sys_order(order_id) ON DELETE CASCADE,
  CONSTRAINT fk_order_item_menu FOREIGN KEY (primary_item_id) REFERENCES sys_menu_item(item_id)
) ENGINE=InnoDB;

-- 8. Escrow Transactions (EscrowTransaction entity)
CREATE TABLE sys_escrow_transaction (
  transaction_id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL UNIQUE,
  total_held_amount DECIMAL(8, 2) NOT NULL,
  compensation_amount DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
  escrow_status VARCHAR(20) NOT NULL,
  held_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at DATETIME NULL,
  CONSTRAINT fk_escrow_order FOREIGN KEY (order_id) REFERENCES sys_order(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Delivery Proofs (DeliveryProof entity)
CREATE TABLE sys_delivery_proof (
  proof_id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL UNIQUE,
  payment_receipt_photo_url VARCHAR(255) NULL,
  drop_off_photo_url VARCHAR(255) NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_proof_order FOREIGN KEY (order_id) REFERENCES sys_order(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Anonymous Chat Sessions (ChatSession entity)
CREATE TABLE sys_chat_session (
  session_id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chat_session_order FOREIGN KEY (order_id) REFERENCES sys_order(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Anonymous Chat Messages (ChatMessage entity)
CREATE TABLE sys_chat_message (
  message_id VARCHAR(36) PRIMARY KEY,
  session_id VARCHAR(36) NOT NULL,
  sender_user_id VARCHAR(36) NOT NULL,
  sender_pseudonym VARCHAR(64) NOT NULL,
  sender_role VARCHAR(24) NOT NULL,
  content TEXT NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chat_msg_session FOREIGN KEY (session_id) REFERENCES sys_chat_session(session_id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_msg_sender FOREIGN KEY (sender_user_id) REFERENCES sys_campus_user(user_id)
) ENGINE=InnoDB;

-- 12. Disputes (Dispute entity)
CREATE TABLE sys_dispute (
  dispute_id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL UNIQUE,
  admin_id VARCHAR(36) NULL,
  reason TEXT NOT NULL,
  evidence_photo_url VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  resolution_decision VARCHAR(128) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  CONSTRAINT fk_dispute_order FOREIGN KEY (order_id) REFERENCES sys_order(order_id) ON DELETE CASCADE,
  CONSTRAINT fk_dispute_admin FOREIGN KEY (admin_id) REFERENCES sys_campus_user(user_id)
) ENGINE=InnoDB;

-- 13. System Audit Log (AuditLogger entity)
CREATE TABLE sys_audit_log (
  log_id VARCHAR(36) PRIMARY KEY,
  entity_type VARCHAR(32) NOT NULL,
  entity_id VARCHAR(36) NOT NULL,
  event_action VARCHAR(64) NOT NULL,
  details TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
