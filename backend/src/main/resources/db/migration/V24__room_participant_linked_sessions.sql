-- A participant's own session that tracks the time they spend in a host's room.
ALTER TABLE session
    ADD COLUMN host_session_id UUID REFERENCES session(id) ON DELETE SET NULL;

CREATE INDEX ix_session_host_live
    ON session (host_session_id)
    WHERE host_session_id IS NOT NULL AND ended_at IS NULL;

ALTER TABLE session_join_request
    DROP CONSTRAINT IF EXISTS ck_session_join_request_status;

ALTER TABLE session_join_request
    ADD CONSTRAINT ck_session_join_request_status CHECK (
        status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'LEFT', 'KICKED')
    );

ALTER TABLE notification
    DROP CONSTRAINT IF EXISTS ck_notification_type;

ALTER TABLE notification
    ADD CONSTRAINT ck_notification_type CHECK (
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
            'SESSION_PARTICIPANT_JOINED'
        )
    );
