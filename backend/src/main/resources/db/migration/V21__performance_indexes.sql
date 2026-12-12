-- Live sessions: the stale-session sweeper (every 60s), the live-session lookup on every
-- heartbeat and "one live session per user" checks all filter on ended_at IS NULL.
CREATE INDEX IF NOT EXISTS ix_session_live_user
    ON session (user_id)
    WHERE ended_at IS NULL;

-- Friend suggestions count recent likes given by a user.
CREATE INDEX IF NOT EXISTS ix_session_reaction_user_created
    ON session_reaction (user_id, created_at DESC);

-- Friend suggestions scan sessions started in the last 30 days.
CREATE INDEX IF NOT EXISTS ix_session_started
    ON session (started_at DESC);
