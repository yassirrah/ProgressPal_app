package org.progresspalbackend.progresspalbackend.dto.challenge;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ChallengeDto(
        UUID id,
        String title,
        UUID creatorId,
        LocalDate startsOn,
        LocalDate endsOn,
        String state,
        String myStatus,
        List<ChallengeStandingDto> standings
) {
}
