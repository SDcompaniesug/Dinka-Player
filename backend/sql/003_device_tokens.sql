-- 003_device_tokens.sql
-- Stores registered FCM device tokens and topic subscriptions for Vesper Music listeners

CREATE TABLE IF NOT EXISTS device_tokens (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  device_id_hash TEXT NOT NULL UNIQUE,
  fcm_token TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'vesper_all',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_tokens_active
  ON device_tokens (is_active, topic);
