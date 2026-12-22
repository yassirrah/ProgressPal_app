package org.progresspalbackend.progresspalbackend.dto.planned;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PlannedSessionCreateDto(String title, Instant scheduledAt, List<UUID> friendIds) {
}
