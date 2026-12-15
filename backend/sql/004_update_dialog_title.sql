-- 004_update_dialog_title.sql
-- Adds admin-editable update dialog title and message columns

ALTER TABLE update_config
  ADD COLUMN IF NOT EXISTS update_dialog_title TEXT NOT NULL
    DEFAULT 'A new release of Vesper Music is ready to download & install.';

ALTER TABLE update_config
  ADD COLUMN IF NOT EXISTS update_dialog_message TEXT NOT NULL
    DEFAULT 'An updated version is available. Download it to get the latest improvements.';

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS resource_type TEXT NOT NULL DEFAULT '';

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS resource_id TEXT NOT NULL DEFAULT '';
