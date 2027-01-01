-- The zone whose calendar a challenge's days follow: its creator's. Existing challenges were counted in UTC.
ALTER TABLE challenge ADD COLUMN time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC';
