/**
 * Database Schema for Subscription Engine
 * MySQL Database Setup Script
 * 
 * Run this script to create the database and tables
 * 
 * mysql -u root -p < database.sql
 */

-- Create database if not exists
CREATE DATABASE IF NOT EXISTS subscription_engine;
USE subscription_engine;

-- ============================================
-- USERS TABLE
-- Stores user account information
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') DEFAULT 'user',
  status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role (role)
);

-- ============================================
-- PLANS TABLE
-- Stores subscription plan information
-- ============================================
CREATE TABLE IF NOT EXISTS plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plan_name VARCHAR(50) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  billing_cycle ENUM('monthly', 'yearly') DEFAULT 'monthly',
  features TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_plan_name (plan_name)
);

-- ============================================
-- SUBSCRIPTIONS TABLE
-- Stores user subscription information
-- ============================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  plan_id INT NOT NULL,
  start_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  status ENUM('active', 'expired', 'cancelled') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status)
);

-- ============================================
-- PAYMENTS TABLE
-- Stores payment history
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  plan_id INT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  payment_status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_payment_status (payment_status)
);

-- ============================================
-- CONTENT TABLE
-- Stores content items
-- ============================================
CREATE TABLE IF NOT EXISTS content (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  content_type ENUM('article', 'video', 'download') NOT NULL,
  tier_required ENUM('free', 'basic', 'premium') DEFAULT 'free',
  content_url VARCHAR(500),
  thumbnail_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_content_type (content_type),
  INDEX idx_tier_required (tier_required)
);

-- ============================================
-- ACCESS_LOGS TABLE
-- Tracks content access for analytics
-- ============================================
CREATE TABLE IF NOT EXISTS access_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  content_id INT NOT NULL,
  access_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  access_status ENUM('granted', 'denied') DEFAULT 'granted',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_access_time (access_time)
);

-- ============================================
-- Insert Default Plans
-- ============================================
INSERT INTO plans (plan_name, price, billing_cycle, features) VALUES 
('Free', 0.00, 'monthly', 'Basic dashboard, Limited content access'),
('Basic', 9.99, 'monthly', 'Access to articles, Access to videos, Standard support'),
('Premium', 19.99, 'monthly', 'Access to articles, Access to videos, Downloadable premium resources, Full dashboard, Priority support, Early access to new features');

-- ============================================
-- Insert Sample Content
-- ============================================
INSERT INTO content (title, description, content_type, tier_required, content_url) VALUES
-- Free Content
('Welcome to Our Platform', 'Get started with our streaming service', 'article', 'free', '/content/welcome.html'),
('Introduction Video', 'Learn about our features', 'video', 'free', '/videos/intro.mp4'),
('Free Daily News', 'Stay updated with latest news', 'article', 'free', '/content/news1.html'),

-- Basic Content (requires Basic or Premium)
('Programming Basics', 'Learn programming fundamentals', 'article', 'basic', '/content/programming-basics.html'),
('Web Development Tutorial', 'Complete web dev course', 'video', 'basic', '/videos/webdev.mp4'),
('JavaScript Guide', 'Master JavaScript step by step', 'article', 'basic', '/content/javascript.html'),
('CSS Mastery Course', 'Become a CSS expert', 'video', 'basic', '/videos/css-mastery.mp4'),

-- Premium Content (requires Premium only)
('Advanced Algorithms', 'Master advanced algorithms and data structures', 'article', 'premium', '/content/advanced-algo.html'),
('Full Stack Development Pro', 'Complete full stack course with projects', 'video', 'premium', '/videos/fullstack-pro.mp4'),
('Premium Resource Pack', 'Download exclusive resources', 'download', 'premium', '/downloads/premium-pack.zip'),
('VIP Support Access', 'Priority support for premium members', 'article', 'premium', '/content/vip-support.html'),
('Exclusive Masterclass', 'Watch expert masterclass sessions', 'video', 'premium', '/videos/masterclass.mp4');

-- ============================================
-- Create Admin User (password: admin123)
-- Default admin account for testing
-- ============================================
-- Note: Password will be hashed when inserted via application
-- This is a placeholder - the application will create the admin user on first run

