-- QuoteLocal schema for Grok Build Postgres.
-- Photos live in quote_photos.bytes. This host has no object store.

CREATE TABLE IF NOT EXISTS contractors (
  id TEXT PRIMARY KEY,
  contact_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  zip TEXT NOT NULL,
  service_radius_miles DOUBLE PRECISION NOT NULL CHECK (service_radius_miles > 0 AND service_radius_miles <= 200),
  rating DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  source TEXT NOT NULL CHECK (source IN ('seed', 'signup')),
  created_at TEXT NOT NULL,
  rating_source_url TEXT CHECK (rating_source_url IS NULL OR rating_source_url LIKE 'https://%'),
  rating_checked_at TEXT
);

CREATE TABLE IF NOT EXISTS contractor_categories (
  contractor_id TEXT NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  PRIMARY KEY (contractor_id, category)
);

CREATE INDEX IF NOT EXISTS idx_contractor_categories_category ON contractor_categories(category);

CREATE TABLE IF NOT EXISTS quote_requests (
  id TEXT PRIMARY KEY,
  homeowner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  zip TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'notified')),
  verification_token_hash TEXT NOT NULL UNIQUE,
  photo_access_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  verified_at TEXT,
  submitter_ip TEXT
);

CREATE INDEX IF NOT EXISTS idx_quote_requests_created ON quote_requests(created_at);

CREATE TABLE IF NOT EXISTS quote_photos (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  original_name TEXT NOT NULL,
  bytes BYTEA NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quote_photos_request ON quote_photos(request_id);

CREATE TABLE IF NOT EXISTS quote_notifications (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  contractor_id TEXT NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  score DOUBLE PRECISION NOT NULL,
  distance_miles DOUBLE PRECISION NOT NULL,
  rating_component DOUBLE PRECISION NOT NULL,
  volume_component DOUBLE PRECISION NOT NULL,
  proximity_component DOUBLE PRECISION NOT NULL,
  sent_at TEXT NOT NULL,
  UNIQUE (request_id, contractor_id)
);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT NOT NULL,
  window_start BIGINT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket_key, window_start)
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  to_address TEXT NOT NULL,
  reply_to TEXT,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  text_body TEXT NOT NULL,
  kind TEXT NOT NULL,
  request_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_created ON email_outbox(created_at);

CREATE TABLE IF NOT EXISTS request_stats (
  day TEXT NOT NULL,
  category TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, category)
);

CREATE TABLE IF NOT EXISTS maintenance (
  id TEXT PRIMARY KEY,
  last_purge_at TEXT NOT NULL
);

INSERT INTO maintenance (id, last_purge_at) VALUES ('purge', '1970-01-01T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;
