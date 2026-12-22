package org.progresspalbackend.progresspalbackend.dto.planned;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PlannedSessionDto(
        UUID id,
        String title,
        Instant scheduledAt,
        UUID hostId,
        String hostUsername,
        String myStatus,
        List<Attendee> attendees
) {
    public record Attendee(UUID userId, String username, String status) {
    }
}
