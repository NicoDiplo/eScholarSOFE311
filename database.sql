CREATE DATABASE IF NOT EXISTS eScholarDatabase;
USE eScholarDatabase;

-- =========================================================
-- ACCOUNTS
-- =========================================================

-- Students' login accounts
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Admins' login accounts
CREATE TABLE IF NOT EXISTS Admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================
-- PROFILES
-- =========================================================

-- Student information (one profile per student account)
CREATE TABLE IF NOT EXISTS student_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,

  -- Personal info
  first_name VARCHAR(50) NOT NULL,
  middle_name VARCHAR(50),
  last_name VARCHAR(50) NOT NULL,
  suffix VARCHAR(10),
  birthdate DATE NOT NULL,
  sex ENUM('Male', 'Female') NOT NULL,
  civil_status ENUM('Single', 'Married', 'Widowed', 'Separated') DEFAULT 'Single',
  mobile_number VARCHAR(20) NOT NULL,  -- e.g. 09171234567 or +639171234567

  -- Address
  country VARCHAR(60) NOT NULL DEFAULT 'Philippines',
  province VARCHAR(60) NOT NULL,
  city_municipality VARCHAR(60) NOT NULL,
  barangay VARCHAR(60) NOT NULL,
  home_address VARCHAR(255) NOT NULL,  -- house no., street, subdivision
  zip_code VARCHAR(10),

  -- Family background
  mother_name VARCHAR(100),
  mother_occupation VARCHAR(100),
  father_name VARCHAR(100),
  father_occupation VARCHAR(100),
  guardian_name VARCHAR(100),
  annual_family_income DECIMAL(12,2),  -- per annum (collected later; NULL until the student fills it in)
  number_of_siblings INT DEFAULT 0,

  -- Education
  school_name VARCHAR(150),
  course_or_strand VARCHAR(100),
  year_level VARCHAR(30),

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_student_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Admin information (one profile per admin account)
CREATE TABLE IF NOT EXISTS admin_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL UNIQUE,
  first_name VARCHAR(50) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  position VARCHAR(100),
  office_or_organization VARCHAR(150),
  mobile_number VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_admin_profile
    FOREIGN KEY (admin_id) REFERENCES Admins(id) ON DELETE CASCADE
);

-- =========================================================
-- SCHOLARSHIPS
-- =========================================================

CREATE TABLE IF NOT EXISTS scholarships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,                    -- admin who listed it

  title VARCHAR(150) NOT NULL,
  description TEXT,
  provider VARCHAR(150),                    -- sponsoring org / office
  requirements TEXT,                        -- documents needed
  benefit_amount DECIMAL(12,2),
  slots INT,

  -- School year the scholarship is for, format 'YYYY-YYYY' (e.g. '2026-2027')
  school_year VARCHAR(9) NOT NULL,

  -- Application window (when "Apply Now" opens and ends)
  application_start DATETIME NOT NULL,
  application_end DATETIME NOT NULL,

  -- Optional eligibility filters
  max_annual_income DECIMAL(12,2),

  -- Location the scholarship is for
  -- location_scope tells which columns below are enforced, e.g.
  --   'barangay' -> Scholarship A is only for Brgy A in City X, Province Y
  location_scope ENUM('nationwide', 'province', 'city_municipality', 'barangay')
    NOT NULL DEFAULT 'nationwide',
  country VARCHAR(60) DEFAULT 'Philippines',
  province VARCHAR(60),
  city_municipality VARCHAR(60),
  barangay VARCHAR(60),

  status ENUM('draft', 'open', 'closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_scholarship_admin
    FOREIGN KEY (admin_id) REFERENCES Admins(id),
  CONSTRAINT chk_application_dates
    CHECK (application_end > application_start),

  -- Location fields must match the chosen scope
  CONSTRAINT chk_scope CHECK (
    (location_scope = 'nationwide')
    OR (location_scope = 'province' AND province IS NOT NULL)
    OR (location_scope = 'city_municipality' AND province IS NOT NULL AND city_municipality IS NOT NULL)
    OR (location_scope = 'barangay' AND province IS NOT NULL AND city_municipality IS NOT NULL AND barangay IS NOT NULL)
  )
);

CREATE INDEX idx_scholarship_location
  ON scholarships (province, city_municipality, barangay);
-- For "open scholarships in the current application window"
CREATE INDEX idx_scholarship_open_window
  ON scholarships (status, application_start, application_end);
CREATE INDEX idx_scholarship_school_year
  ON scholarships (school_year);

-- Filter by school year, e.g.:
-- SELECT * FROM scholarships WHERE school_year = '2026-2027';

-- =========================================================
-- APPLICATIONS (students applying to scholarships)
-- =========================================================

CREATE TABLE IF NOT EXISTS applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scholarship_id INT NOT NULL,
  user_id INT NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  remarks VARCHAR(255),
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  -- Audit trail: which admin reviewed it and when
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,

  UNIQUE KEY uq_one_application (scholarship_id, user_id),  -- no double applying
  CONSTRAINT fk_app_scholarship
    FOREIGN KEY (scholarship_id) REFERENCES scholarships(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES Admins(id)
);

-- Fast "my applications" lookups
CREATE INDEX idx_app_user ON applications (user_id);

-- =========================================================
-- EXAMPLE QUERY: scholarships a given student can currently apply to
-- =========================================================
-- SELECT s.*
-- FROM scholarships s
-- JOIN student_profiles p ON p.user_id = 1
-- WHERE s.status = 'open'
--   AND NOW() BETWEEN s.application_start AND s.application_end
--   AND (s.max_annual_income IS NULL OR p.annual_family_income <= s.max_annual_income)
--   AND (
--        s.location_scope = 'nationwide'
--     OR (s.location_scope = 'province'          AND s.province = p.province)
--     OR (s.location_scope = 'city_municipality' AND s.province = p.province
--                                                AND s.city_municipality = p.city_municipality)
--     OR (s.location_scope = 'barangay'          AND s.province = p.province
--                                                AND s.city_municipality = p.city_municipality
--                                                AND s.barangay = p.barangay)
--   );