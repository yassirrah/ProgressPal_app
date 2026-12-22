CREATE TABLE planned_session (
    id UUID PRIMARY KEY,
    host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(80) NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    reminded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_planned_session_scheduled ON planned_session (scheduled_at);

CREATE TABLE planned_session_invitee (
    id UUID PRIMARY KEY,
    planned_session_id UUID NOT NULL REFERENCES planned_session(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL,
    CONSTRAINT ck_planned_session_invitee_status CHECK (status IN ('INVITED', 'GOING', 'DECLINED'))
);

CREATE UNIQUE INDEX ux_planned_session_invitee ON planned_session_invitee (planned_session_id, user_id);
CREATE INDEX ix_planned_session_invitee_user ON planned_session_invitee (user_id);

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
        'CHALLENGE_INVITE',
        'PLANNED_SESSION_INVITE',
        'PLANNED_SESSION_REMINDER'
    )
);

ALTER TABLE notification DROP CONSTRAINT IF EXISTS ck_notification_resource_type;
ALTER TABLE notification ADD CONSTRAINT ck_notification_resource_type CHECK (
    resource_type IS NULL OR resource_type IN ('FRIEND_REQUEST', 'SESSION', 'COMMENT', 'REACTION', 'CHALLENGE', 'PLANNED_SESSION')
);
