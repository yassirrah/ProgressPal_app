package org.progresspalbackend.progresspalbackend.dto.session;

import java.util.UUID;

/**
 * Result of entering a room. {@code linkedSessionId} is the participant's own session that tracks
 * their study time (null for the host, or when they already have another live session).
 * {@code joined} is true when this call newly admitted them.
 */
public record RoomEnterDto(UUID sessionId, UUID linkedSessionId, boolean joined) {}
