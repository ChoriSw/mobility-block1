CREATE TABLE plans (
  id TEXT PRIMARY KEY,
  coach_key_hash TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  client_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  done TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX plans_coach_key_hash_idx ON plans (coach_key_hash);

CREATE TABLE plan_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  viewed_at TEXT NOT NULL
);
CREATE INDEX plan_views_plan_viewed_idx ON plan_views (plan_id, viewed_at);
