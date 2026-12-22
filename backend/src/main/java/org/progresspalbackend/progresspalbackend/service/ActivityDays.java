package org.progresspalbackend.progresspalbackend.service;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** Days with sessions, as the viewer's calendar sees them. */
final class ActivityDays {

    private ActivityDays() {
    }

    /** The viewer's time zone, or UTC when it is missing or unknown. */
    static ZoneId zone(String name) {
        if (name == null || name.isBlank()) {
            return ZoneOffset.UTC;
        }
        try {
            return ZoneId.of(name);
        } catch (DateTimeException ex) {
            return ZoneOffset.UTC;
        }
    }

    static Map<LocalDate, Long> countByDay(Collection<Instant> startTimes, ZoneId zone) {
        return startTimes.stream().collect(Collectors.groupingBy(
                start -> LocalDate.ofInstant(start, zone), TreeMap::new, Collectors.counting()));
    }

    /** Consecutive days up to today. A day with nothing yet does not break the streak until it is over. */
    static int currentStreak(Collection<Instant> startTimes, ZoneId zone, Instant now) {
        Map<LocalDate, Long> days = countByDay(startTimes, zone);
        LocalDate day = LocalDate.ofInstant(now, zone);
        if (!days.containsKey(day)) {
            day = day.minusDays(1);
        }
        int streak = 0;
        while (days.containsKey(day)) {
            streak++;
            day = day.minusDays(1);
        }
        return streak;
    }
}
