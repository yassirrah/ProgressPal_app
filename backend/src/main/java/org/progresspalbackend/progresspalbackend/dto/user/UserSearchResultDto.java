package org.progresspalbackend.progresspalbackend.dto.user;

import java.time.Instant;
import java.util.UUID;

/** Public view of a user returned by search; deliberately omits email. */
public record UserSearchResultDto(
        UUID id,
        String username,
        String profileImage,
        String bio,
        Instant createdAt) { }
