package org.progresspalbackend.progresspalbackend.dto.feed;

import org.progresspalbackend.progresspalbackend.domain.Visibility;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record FeedSessionDto(UUID id,
                             UUID userId,
                             String username,
                             String profileImage,
                             UUID activityTypeId,
                             String activityTypeName,
                             String title,
                             BigDecimal metricValue,
                             String metricLabel,
                             Instant startedAt,
                             Instant endedAt,
                             Instant pausedAt,
                             Long pausedDurationSeconds,
                             boolean paused,
                             boolean ongoing,
                             Visibility visibility,
                             long likesCount,
                             boolean likedByMe,
                             long commentCount,
                             Map<String, Long> reactionCounts,
                             List<String> myReactions,
                             long participantCount) {}
