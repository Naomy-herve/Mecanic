-- Centralized image storage for KIA PIÈCE.
-- Uploaded photos remain private drafts until attached to a product.
CREATE TABLE IF NOT EXISTS product_media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/webp')),
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 4194304),
  sha256 CHAR(64) NOT NULL,
  content BYTEA NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_media_assets_product_idx ON product_media_assets(product_id) WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS product_media_assets_status_created_idx ON product_media_assets(status,created_at DESC);
INSERT INTO schema_migrations(version)
VALUES ('20261215_product_media_assets')
ON CONFLICT (version) DO NOTHING;
