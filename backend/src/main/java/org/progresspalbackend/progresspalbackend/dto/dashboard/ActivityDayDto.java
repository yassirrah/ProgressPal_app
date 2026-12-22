package org.progresspalbackend.progresspalbackend.dto.dashboard;

import java.time.LocalDate;

public record ActivityDayDto(LocalDate date, long sessions) {
}
