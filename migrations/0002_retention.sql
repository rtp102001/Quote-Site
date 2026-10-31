-- Anonymous daily counts kept after 48h purge of request data. No PII.
CREATE TABLE request_stats (
  day TEXT NOT NULL,
  category TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, category)
);
CREATE INDEX idx_quote_requests_created ON quote_requests(created_at);
