package org.progresspalbackend.progresspalbackend.dto.session;

import java.time.Instant;
import java.util.UUID;

public record RoomPresenceDto(
        UUID userId,
        String username,
        String profileImage,
        double x,
        double y,
        String facing,
        String pose,
        String seatId,
        Instant updatedAt,
        String emote,
        Instant emoteAt
) {}
