-- Per-user tab layouts for KIA PIÈCE workspaces.
-- This migration is additive and does not alter existing business records.
CREATE TABLE IF NOT EXISTS user_navigation_tabs (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace TEXT NOT NULL CHECK (workspace IN ('storefront','admin')),
  tabs JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tabs)='array'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,workspace)
);
CREATE INDEX IF NOT EXISTS user_navigation_tabs_updated_idx
  ON user_navigation_tabs(updated_at DESC);
INSERT INTO schema_migrations(version)
VALUES('20261215_user_navigation_tabs')
ON CONFLICT(version) DO NOTHING;
