ALTER TABLE session_reaction
    DROP CONSTRAINT IF EXISTS ck_session_reaction_type;

ALTER TABLE session_reaction
    ADD CONSTRAINT ck_session_reaction_type CHECK (type IN ('LIKE', 'FIRE', 'CLAP', 'MUSCLE'));
