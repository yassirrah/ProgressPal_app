package org.progresspalbackend.progresspalbackend.dto.challenge;

import java.util.UUID;

public record ChallengeStandingDto(
        UUID userId,
        String username,
        String profileImage,
        String status,
        long focusSeconds,
        Integer rank
) {
}
