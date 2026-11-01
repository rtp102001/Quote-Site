-- Ratings may only be shown or used when they come from a citable public source (e.g. a Google Business Profile URL).
ALTER TABLE contractors ADD COLUMN rating_source_url TEXT CHECK (rating_source_url IS NULL OR rating_source_url LIKE 'https://%');
ALTER TABLE contractors ADD COLUMN rating_checked_at TEXT;
