package org.progresspalbackend.progresspalbackend.dto.dashboard;

import java.time.LocalDate;

public record WeeklyTargetDto(
        Integer targetMinutes,
        long weekSeconds,
        LocalDate weekStart
) {
}
