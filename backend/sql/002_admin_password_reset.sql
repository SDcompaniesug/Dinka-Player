-- 002_admin_password_reset.sql
-- Adds hashed 6-digit password-reset PIN storage with expiry and brute-force attempt tracking

CREATE TABLE IF NOT EXISTS admin_password_resets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_password_resets_admin_id
  ON admin_password_resets (admin_id, expires_at DESC);
