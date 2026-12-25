-- Astrology app (/astrology). The rules themselves are private: they are loaded straight into D1
-- and are never committed here. The book and section behind each id are in the private rules file. The app answers "unavailable" until they are loaded.
CREATE TABLE IF NOT EXISTS astro_rules (
  id        TEXT PRIMARY KEY,
  topic     TEXT NOT NULL,
  condition TEXT NOT NULL,               -- JSON array of facts that must all be true
  tone      INTEGER NOT NULL,            -- 1 favourable, 0 neutral, -1 caution
  weight    INTEGER NOT NULL,
  meaning   TEXT NOT NULL
);

-- AI wording only. The chart and the reading itself are not capped, because they use no AI.
-- One report rewrites up to 10 short sections, so this stays low to share the free daily allowance.
INSERT OR IGNORE INTO demo_settings (demo, enabled, daily_cap) VALUES ('astrology', 1, 8);
