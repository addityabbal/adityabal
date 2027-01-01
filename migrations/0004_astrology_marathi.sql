-- Marathi readings for the astrology report, one per row of astro_rules. The text is private and is not in this repository.
-- If the table is missing, or a report has a reading without Marathi, visitors simply don't get the Marathi button.
CREATE TABLE IF NOT EXISTS astro_rules_mr (
  id      TEXT PRIMARY KEY,
  meaning TEXT NOT NULL
);
