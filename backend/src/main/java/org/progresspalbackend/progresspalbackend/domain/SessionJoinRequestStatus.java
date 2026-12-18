package org.progresspalbackend.progresspalbackend.domain;

public enum SessionJoinRequestStatus {
    PENDING,
    ACCEPTED,
    REJECTED,
    /** The participant left the room; they may enter again while the session is live. */
    LEFT,
    /** The host removed the participant; they cannot enter again. */
    KICKED
}
