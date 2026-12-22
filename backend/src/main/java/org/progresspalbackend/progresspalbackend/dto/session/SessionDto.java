package org.progresspalbackend.progresspalbackend.dto.session;

import org.progresspalbackend.progresspalbackend.domain.GoalType;
import org.progresspalbackend.progresspalbackend.domain.Visibility;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record SessionDto(
        UUID id,
        UUID userId,
        UUID activityTypeId,
        String title,
        String description,
        Instant startedAt,
        Instant endedAt,
        Instant pausedAt,
        Long pausedDurationSeconds,
        BigDecimal metricValue,
        BigDecimal metricCurrentValue,
        GoalType goalType,
        BigDecimal goalTarget,
        String goalNote,
        BigDecimal goalDone,
        Boolean goalAchieved,
        Visibility visibility,
        boolean paused,
        boolean ongoing,
        long likesCount,
        boolean likedByMe,
        long commentCount,
        Map<String, Long> reactionCounts,
        List<String> myReactions,
        /** Set on a room participant's own session: the host session whose room they are in. */
        UUID hostSessionId,
        /** People in the room of a session: the host plus everyone accepted into it. */
        long participantCount
) {
    public SessionDto withSocialSummary(long likesCount,
                                        boolean likedByMe,
                                        long commentCount,
                                        Map<String, Long> reactionCounts,
                                        List<String> myReactions,
                                        long participantCount) {
        return new SessionDto(
                id,
                userId,
                activityTypeId,
                title,
                description,
                startedAt,
                endedAt,
                pausedAt,
                pausedDurationSeconds,
                metricValue,
                metricCurrentValue,
                goalType,
                goalTarget,
                goalNote,
                goalDone,
                goalAchieved,
                visibility,
                paused,
                ongoing,
                likesCount,
                likedByMe,
                commentCount,
                reactionCounts,
                myReactions,
                hostSessionId,
                participantCount
        );
    }

    /** The description is the owner's own note, so it is dropped before other people see the session. */
    public SessionDto withoutPrivateNote() {
        return new SessionDto(
                id,
                userId,
                activityTypeId,
                title,
                null,
                startedAt,
                endedAt,
                pausedAt,
                pausedDurationSeconds,
                metricValue,
                metricCurrentValue,
                goalType,
                goalTarget,
                goalNote,
                goalDone,
                goalAchieved,
                visibility,
                paused,
                ongoing,
                likesCount,
                likedByMe,
                commentCount,
                reactionCounts,
                myReactions,
                hostSessionId,
                participantCount
        );
    }
}
