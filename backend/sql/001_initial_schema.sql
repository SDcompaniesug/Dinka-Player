-- 001_initial_schema.sql
-- Initial Vesper ecosystem relational tables in Neon PostgreSQL

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_state (
  id INTEGER PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS update_config (
  id INTEGER PRIMARY KEY,
  update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  force_update BOOLEAN NOT NULL DEFAULT FALSE,
  latest_version_code INTEGER NOT NULL DEFAULT 2,
  latest_version_name TEXT NOT NULL DEFAULT '2.0.0',
  min_supported_version_code INTEGER NOT NULL DEFAULT 2,
  apk_download_url TEXT NOT NULL DEFAULT '',
  apk_sha256 TEXT NOT NULL DEFAULT '',
  expected_signer_sha256 TEXT NOT NULL DEFAULT 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3',
  changelog TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS remote_themes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  bg_top TEXT NOT NULL,
  bg_mid TEXT NOT NULL,
  bg_bottom TEXT NOT NULL,
  card_surface TEXT NOT NULL,
  solid_surface TEXT NOT NULL,
  accent TEXT NOT NULL,
  accent_secondary TEXT NOT NULL,
  is_full_solid BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  cta_label TEXT NOT NULL DEFAULT '',
  cta_url TEXT NOT NULL DEFAULT '',
  dismissible BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_links (
  id INTEGER PRIMARY KEY,
  rate_app_url TEXT NOT NULL,
  share_app_text TEXT NOT NULL,
  share_app_url TEXT NOT NULL,
  telegram_url TEXT NOT NULL,
  whatsapp_url TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS device_sessions (
  device_id_hash TEXT PRIMARY KEY,
  app_version TEXT NOT NULL DEFAULT '',
  version_code INTEGER NOT NULL DEFAULT 0,
  android_sdk INTEGER NOT NULL DEFAULT 0,
  allowed BOOLEAN NOT NULL DEFAULT TRUE,
  blocked_reason TEXT NOT NULL DEFAULT '',
  session_token_hash TEXT NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS crash_reports (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  app_version TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  device_model TEXT NOT NULL,
  android_version TEXT NOT NULL,
  sdk_int INTEGER NOT NULL,
  stack_trace TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  sender_name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  app_version TEXT NOT NULL,
  device_model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  admin_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL DEFAULT '',
  resource_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO app_state (id, revision) VALUES (1, 1) ON CONFLICT (id) DO NOTHING;

INSERT INTO update_config (id, update_enabled, force_update, latest_version_code, latest_version_name, min_supported_version_code)
VALUES (1, FALSE, FALSE, 2, '2.0.0', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_links (id, rate_app_url, share_app_text, share_app_url, telegram_url, whatsapp_url)
VALUES (
  1,
  'https://play.google.com/store/apps/details?id=com.vesper.music',
  'Listen to lossless offline music with Vesper Music!',
  'https://t.me/androidcus',
  'https://t.me/androidcus',
  'https://wa.me/+256708562567'
)
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_remote_themes_enabled_sort ON remote_themes (enabled, sort_order);
CREATE INDEX IF NOT EXISTS idx_announcements_active_updated ON announcements (active, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
