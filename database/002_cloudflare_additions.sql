-- ADDITIVE ONLY: new optional columns and new tables. No existing row or column is changed.
-- Review database/audit.sql results first. Test on a Neon branch, then run by hand.
BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS landlord_name TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS customer_cleared_at TIMESTAMPTZ;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS landlord_cleared_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS property_views (
  property_id TEXT NOT NULL,
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (property_id, day)
);
CREATE TABLE IF NOT EXISTS blocked_users (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id TEXT NOT NULL,
  property_id TEXT,
  reported_user_id TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMIT;
