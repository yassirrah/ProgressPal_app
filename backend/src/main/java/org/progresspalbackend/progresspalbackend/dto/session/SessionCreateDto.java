package org.progresspalbackend.progresspalbackend.dto.session;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.progresspalbackend.progresspalbackend.domain.GoalType;
import org.progresspalbackend.progresspalbackend.domain.Visibility;

import java.math.BigDecimal;
import java.util.UUID;

public record SessionCreateDto(
//        UUID userId,
        @NotNull(message = "activityTypeId is required.")
        UUID activityTypeId,

        @Size(max = 120, message = "title must be at most 120 characters.")
        String title,

        @Size(max = 2000, message = "description must be at most 2000 characters.")
        String description,

        @NotNull(message = "visibility is required.")
        Visibility visibility,

        GoalType goalType,

        BigDecimal goalTarget,

        @Size(max = 255, message = "goalNote must be at most 255 characters.")
        String goalNote,

        Boolean notifyFriends
) {}
