CREATE TABLE challenge (
    id UUID PRIMARY KEY,
    creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(80) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_challenge_dates CHECK (ends_on >= starts_on)
);

CREATE TABLE challenge_participant (
    id UUID PRIMARY KEY,
    challenge_id UUID NOT NULL REFERENCES challenge(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_challenge_participant_status CHECK (status IN ('INVITED', 'JOINED', 'DECLINED'))
);

CREATE UNIQUE INDEX ux_challenge_participant ON challenge_participant (challenge_id, user_id);
CREATE INDEX ix_challenge_participant_user ON challenge_participant (user_id);

ALTER TABLE notification DROP CONSTRAINT IF EXISTS ck_notification_type;
ALTER TABLE notification ADD CONSTRAINT ck_notification_type CHECK (
    type IN (
        'FRIEND_REQUEST_RECEIVED',
        'FRIEND_REQUEST_ACCEPTED',
        'SESSION_JOIN_REQUEST_RECEIVED',
        'SESSION_JOIN_REQUEST_ACCEPTED',
        'SESSION_ROOM_MESSAGE_RECEIVED',
        'SESSION_COMMENT',
        'SESSION_LIKE',
        'SESSION_STARTED',
        'SESSION_CHEER',
        'SESSION_PARTICIPANT_JOINED',
        'CHALLENGE_INVITE'
    )
);

ALTER TABLE notification DROP CONSTRAINT IF EXISTS ck_notification_resource_type;
ALTER TABLE notification ADD CONSTRAINT ck_notification_resource_type CHECK (
    resource_type IS NULL OR resource_type IN ('FRIEND_REQUEST', 'SESSION', 'COMMENT', 'REACTION', 'CHALLENGE')
);
