-- Baseline for an EMPTY database only, mirroring the columns of the existing Androva tables.
-- On your current database you do NOT need this file: run migrations/002 instead.
-- Creates structure only. No records are inserted and nothing is dropped.
-- After this file, run migrations/002_cloudflare_additions.sql.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name VARCHAR, email VARCHAR, phone VARCHAR, role VARCHAR,
  verified BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY, landlord_id TEXT, title VARCHAR, category VARCHAR, property_type VARCHAR,
  listing_type VARCHAR, price NUMERIC, currency VARCHAR DEFAULT 'MWK', district VARCHAR, location VARCHAR,
  description TEXT, bedrooms INTEGER, bathrooms INTEGER, size NUMERIC, phone VARCHAR,
  image_1 TEXT, image_2 TEXT, amenities JSONB DEFAULT '[]', extras JSONB DEFAULT '{}', landmarks TEXT,
  featured BOOLEAN DEFAULT FALSE, status VARCHAR DEFAULT 'active', views INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS saved_properties (
  id BIGSERIAL PRIMARY KEY, user_id TEXT, property_id TEXT, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, property_id TEXT, customer_id TEXT, landlord_id TEXT,
  blocked BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY, conversation_id TEXT, sender_id TEXT, message_text TEXT, attachment_url TEXT,
  attachment_type VARCHAR, is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS viewing_requests (
  id BIGSERIAL PRIMARY KEY, property_id TEXT, user_id TEXT, landlord_id TEXT, requested_date DATE,
  requested_time TIME, note TEXT, status VARCHAR DEFAULT 'pending', created_at TIMESTAMPTZ DEFAULT now()
);
COMMIT;
