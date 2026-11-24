-- ============================================================================
-- NeerThikana (নীরঠিকানা) - MySQL Database Schema
-- Optimized for Dhaka Rental Market with Total Monthly Cost Indexing
-- ============================================================================

CREATE DATABASE IF NOT EXISTS neerthikana_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE neerthikana_db;

-- 1. Users table (Landlords, Tenants, Admins)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  role ENUM('tenant', 'landlord', 'admin') DEFAULT 'tenant',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Properties table (Feature 1: Rental Listings & Landlord Inventory)
CREATE TABLE IF NOT EXISTS properties (
  id INT AUTO_INCREMENT PRIMARY KEY,
  landlord_id INT NOT NULL,
  district VARCHAR(60) NOT NULL DEFAULT 'Dhaka',
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category ENUM('family', 'bachelor_male', 'bachelor_female', 'sublet') NOT NULL DEFAULT 'family',
  thana VARCHAR(60) NOT NULL,
  area_address VARCHAR(255) NOT NULL,
  size_sqft INT NOT NULL DEFAULT 1000,
  bedrooms INT NOT NULL DEFAULT 1,
  bathrooms INT NOT NULL DEFAULT 1,
  balconies INT NOT NULL DEFAULT 0,
  floor_number INT NOT NULL DEFAULT 1,
  total_floors INT NOT NULL DEFAULT 6,
  has_lift BOOLEAN NOT NULL DEFAULT FALSE,
  gas_type ENUM('titas_line', 'lpg_cylinder', 'none') NOT NULL DEFAULT 'titas_line',
  water_supply ENUM('wasa_24_7', 'wasa_scheduled', 'deep_tubewell') NOT NULL DEFAULT 'wasa_24_7',
  electricity_type ENUM('prepaid', 'postpaid') NOT NULL DEFAULT 'prepaid',
  generator_backup ENUM('full', 'partial', 'none') NOT NULL DEFAULT 'partial',
  bachelor_allowed BOOLEAN NOT NULL DEFAULT FALSE,
  status ENUM('available', 'rented', 'inactive') NOT NULL DEFAULT 'available',
  available_from DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (landlord_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_thana (thana),
  INDEX idx_category (category),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Property Costs table (Feature 2: Total Monthly Cost Calculation)
CREATE TABLE IF NOT EXISTS property_costs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  property_id INT NOT NULL UNIQUE,
  base_rent DECIMAL(10, 2) NOT NULL,
  service_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  est_gas_bill DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  est_water_bill DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  est_electricity_bill DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  advance_deposit_months INT NOT NULL DEFAULT 2,
  total_monthly_cost DECIMAL(10, 2) GENERATED ALWAYS AS (
    base_rent + service_charge + est_gas_bill + est_water_bill + est_electricity_bill
  ) STORED,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  INDEX idx_total_monthly_cost (total_monthly_cost)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Property Photos table
CREATE TABLE IF NOT EXISTS property_photos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  property_id INT NOT NULL,
  photo_url VARCHAR(500) NOT NULL,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
