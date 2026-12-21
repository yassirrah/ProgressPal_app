package org.progresspalbackend.progresspalbackend.dto.challenge;

import java.util.List;
import java.util.UUID;

public record ChallengeCreateDto(String title, Integer durationDays, List<UUID> friendIds) {
}
