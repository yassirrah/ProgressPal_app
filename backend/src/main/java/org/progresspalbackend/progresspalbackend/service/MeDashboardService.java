package org.progresspalbackend.progresspalbackend.service;

import java.time.ZoneId;
import org.progresspalbackend.progresspalbackend.dto.dashboard.ActivityDayDto;
import jakarta.annotation.Nullable;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
import org.progresspalbackend.progresspalbackend.domain.MetricKind;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.dto.dashboard.DurationTrendPointDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardByActivityTypeDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardSummaryDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardTrendsDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MetricTrendPointDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.TopActivityTypeByTimeDto;
import org.progresspalbackend.progresspalbackend.repository.ActivityTypeRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.progresspalbackend.progresspalbackend.dto.dashboard.WeeklyTargetDto;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MeDashboardService {

    private final SessionRepository sessionRepo;
    private final ActivityTypeRepository typeRepo;
    private final UserRepository userRepo;

    /** The last year's days with sessions, for streaks and the activity grid. */
    @Transactional
    public List<ActivityDayDto> getMyActivityDays(UUID userId, @Nullable String zoneName) {
        ZoneId zone = ActivityDays.zone(zoneName);
        Instant from = Instant.now().minus(Duration.ofDays(367));
        return ActivityDays.countByDay(sessionRepo.findStartTimesSince(userId, from), zone).entrySet().stream()
                .map(day -> new ActivityDayDto(day.getKey(), day.getValue()))
                .toList();
    }

    @Transactional
    public MeDashboardSummaryDto getMyDashboardSummary(UUID userId,
                                                       @Nullable LocalDate from,
                                                       @Nullable LocalDate to,
                                                      @Nullable String zoneName) {
        SessionQuerySupport.validateDateRange(from, to);
        ZoneId zone = ActivityDays.zone(zoneName);

        Specification<Session> spec = SessionQuerySupport.buildMySessionsSpec(
                userId,
                from,
                to,
                zone,
                null,
                null,
                SessionQuerySupport.SessionStatusFilter.ALL
        );

        List<Session> sessions = sessionRepo.findAll(spec);
        Instant now = Instant.now();

        long totalDurationSeconds = 0;
        Set<LocalDate> activeDays = new HashSet<>();
        Map<UUID, Long> durationByTypeId = new HashMap<>();

        for (Session session : sessions) {
            activeDays.add(LocalDate.ofInstant(session.getStartedAt(), zone));

            long durationSeconds = computeSessionDurationSeconds(session, now);
            totalDurationSeconds += durationSeconds;

            UUID activityTypeId = session.getActivityType().getId();
            durationByTypeId.merge(activityTypeId, durationSeconds, Long::sum);
        }

        Map<UUID, String> typeNamesById = typeRepo.findAllById(durationByTypeId.keySet()).stream()
                .collect(Collectors.toMap(ActivityType::getId, ActivityType::getName, (a, b) -> a));

        List<TopActivityTypeByTimeDto> top = durationByTypeId.entrySet().stream()
                .sorted(
                        Comparator.<Map.Entry<UUID, Long>>comparingLong(Map.Entry::getValue)
                                .reversed()
                                .thenComparing(entry -> typeNamesById.getOrDefault(entry.getKey(), ""))
                                .thenComparing(Map.Entry::getKey)
                )
                .limit(3)
                .map(entry -> new TopActivityTypeByTimeDto(
                        entry.getKey(),
                        typeNamesById.getOrDefault(entry.getKey(), "Unknown"),
                        entry.getValue()
                ))
                .toList();

        return new MeDashboardSummaryDto(
                sessions.size(),
                totalDurationSeconds,
                activeDays.size(),
                top
        );
    }

    public static final int MAX_WEEKLY_TARGET_MINUTES = 7 * 24 * 60;

    @Transactional
    public WeeklyTargetDto getWeeklyTarget(UUID userId, @Nullable String zoneName) {
        return buildWeeklyTarget(userId, ActivityDays.zone(zoneName));
    }

    @Transactional
    public WeeklyTargetDto setWeeklyTarget(UUID userId, @Nullable Integer minutes, @Nullable String zoneName) {
        if (minutes != null && (minutes <= 0 || minutes > MAX_WEEKLY_TARGET_MINUTES)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "targetMinutes must be between 1 and " + MAX_WEEKLY_TARGET_MINUTES);
        }
        var user = userRepo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setWeeklyTargetMinutes(minutes);
        userRepo.save(user);
        return buildWeeklyTarget(userId, ActivityDays.zone(zoneName));
    }

    private WeeklyTargetDto buildWeeklyTarget(UUID userId, ZoneId zone) {
        var user = userRepo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        LocalDate weekStart = LocalDate.now(zone).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Specification<Session> spec = SessionQuerySupport.buildMySessionsSpec(
                userId, weekStart, null, zone, null, null, SessionQuerySupport.SessionStatusFilter.ALL);
        Instant now = Instant.now();
        long weekSeconds = 0;
        for (Session session : sessionRepo.findAll(spec)) {
            weekSeconds += computeSessionDurationSeconds(session, now);
        }
        return new WeeklyTargetDto(user.getWeeklyTargetMinutes(), weekSeconds, weekStart);
    }

    @Transactional
    public List<MeDashboardByActivityTypeDto> getMyDashboardByActivityType(UUID userId,
                                                                           @Nullable LocalDate from,
                                                                           @Nullable LocalDate to,
                                                      @Nullable String zoneName) {
        SessionQuerySupport.validateDateRange(from, to);
        ZoneId zone = ActivityDays.zone(zoneName);

        Specification<Session> spec = SessionQuerySupport.buildMySessionsSpec(
                userId,
                from,
                to,
                zone,
                null,
                null,
                SessionQuerySupport.SessionStatusFilter.ALL
        );

        List<Session> sessions = sessionRepo.findAll(spec);
        Instant now = Instant.now();
        Map<UUID, ActivityTypeAggregate> aggregates = new HashMap<>();

        for (Session session : sessions) {
            ActivityType activityType = session.getActivityType();
            UUID activityTypeId = activityType.getId();
            MetricKind metricKind = activityType.getMetricKind() == null ? MetricKind.NONE : activityType.getMetricKind();

            ActivityTypeAggregate aggregate = aggregates.computeIfAbsent(activityTypeId, ignoredId ->
                    new ActivityTypeAggregate(
                            activityTypeId,
                            activityType.getName(),
                            metricKind,
                            metricKind == MetricKind.NONE ? null : activityType.getMetricLabel()
                    )
            );

            aggregate.totalSessions++;
            aggregate.totalDurationSeconds += computeSessionDurationSeconds(session, now);

            if (aggregate.metricKind != MetricKind.NONE && session.getMetricValue() != null) {
                aggregate.totalMetricValue = aggregate.totalMetricValue.add(session.getMetricValue());
            }
        }

        return aggregates.values().stream()
                .sorted(
                        Comparator.comparingLong(ActivityTypeAggregate::getTotalDurationSeconds).reversed()
                                .thenComparing(ActivityTypeAggregate::getName)
                                .thenComparing(ActivityTypeAggregate::getActivityTypeId)
                )
                .map(ActivityTypeAggregate::toDto)
                .toList();
    }

    @Transactional
    public MeDashboardTrendsDto getMyDashboardTrends(UUID userId,
                                                     @Nullable LocalDate from,
                                                     @Nullable LocalDate to,
                                                     String bucketRaw,
                                                     @Nullable UUID metricActivityTypeId,
                                                      @Nullable String zoneName) {
        SessionQuerySupport.validateDateRange(from, to);
        ZoneId zone = ActivityDays.zone(zoneName);
        TrendBucket bucket = parseTrendBucket(bucketRaw);

        Specification<Session> spec = SessionQuerySupport.buildMySessionsSpec(
                userId,
                from,
                to,
                zone,
                null,
                null,
                SessionQuerySupport.SessionStatusFilter.ALL
        );

        List<Session> sessions = sessionRepo.findAll(spec);
        Instant now = Instant.now();

        Map<LocalDate, Long> durationByBucket = new TreeMap<>();
        for (Session session : sessions) {
            LocalDate bucketStart = bucketStartOf(session.getStartedAt(), bucket, zone);
            durationByBucket.merge(bucketStart, computeSessionDurationSeconds(session, now), Long::sum);
        }

        List<DurationTrendPointDto> durationSeries = durationByBucket.entrySet().stream()
                .map(entry -> new DurationTrendPointDto(entry.getKey(), entry.getValue()))
                .toList();

        String metricLabel = null;
        List<MetricTrendPointDto> metricSeries = null;

        if (metricActivityTypeId != null) {
            ActivityType metricActivityType = typeRepo.findById(metricActivityTypeId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ActivityType not found"));
            MetricKind metricKind = metricActivityType.getMetricKind() == null ? MetricKind.NONE : metricActivityType.getMetricKind();

            if (metricKind != MetricKind.NONE) {
                metricLabel = metricActivityType.getMetricLabel();
                Map<LocalDate, BigDecimal> metricByBucket = new TreeMap<>();
                for (Session session : sessions) {
                    if (!session.getActivityType().getId().equals(metricActivityTypeId)) {
                        continue;
                    }
                    if (session.getMetricValue() == null) {
                        continue;
                    }
                    LocalDate bucketStart = bucketStartOf(session.getStartedAt(), bucket, zone);
                    metricByBucket.merge(bucketStart, session.getMetricValue(), BigDecimal::add);
                }
                metricSeries = metricByBucket.entrySet().stream()
                        .map(entry -> new MetricTrendPointDto(entry.getKey(), entry.getValue()))
                        .toList();
            }
        }

        return new MeDashboardTrendsDto(
                bucket.name(),
                durationSeries,
                metricActivityTypeId,
                metricLabel,
                metricSeries
        );
    }

    private long computeSessionDurationSeconds(Session session, Instant now) {
        Instant end = session.getEndedAt() == null ? now : session.getEndedAt();
        long rawDurationSeconds = Math.max(0, Duration.between(session.getStartedAt(), end).getSeconds());
        long pausedSeconds = session.getPausedDurationSeconds() == null ? 0L : session.getPausedDurationSeconds();
        if (session.getPausedAt() != null) {
            pausedSeconds += Math.max(0, Duration.between(session.getPausedAt(), end).getSeconds());
        }
        return Math.max(0, rawDurationSeconds - pausedSeconds);
    }

    private LocalDate bucketStartOf(Instant instant, TrendBucket bucket, ZoneId zone) {
        LocalDate day = LocalDate.ofInstant(instant, zone);
        if (bucket == TrendBucket.DAY) {
            return day;
        }
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private TrendBucket parseTrendBucket(@Nullable String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "bucket is required (DAY or WEEK)");
        }
        try {
            return TrendBucket.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid bucket. Use DAY or WEEK");
        }
    }

    private enum TrendBucket {
        DAY,
        WEEK
    }

    private static final class ActivityTypeAggregate {
        private final UUID activityTypeId;
        private final String name;
        private final MetricKind metricKind;
        private final String metricLabel;
        private long totalDurationSeconds;
        private long totalSessions;
        private BigDecimal totalMetricValue;

        private ActivityTypeAggregate(UUID activityTypeId, String name, MetricKind metricKind, String metricLabel) {
            this.activityTypeId = activityTypeId;
            this.name = name;
            this.metricKind = metricKind;
            this.metricLabel = metricLabel;
            this.totalMetricValue = metricKind == MetricKind.NONE ? null : BigDecimal.ZERO;
        }

        private UUID getActivityTypeId() {
            return activityTypeId;
        }

        private String getName() {
            return name == null ? "" : name;
        }

        private long getTotalDurationSeconds() {
            return totalDurationSeconds;
        }

        private MeDashboardByActivityTypeDto toDto() {
            return new MeDashboardByActivityTypeDto(
                    activityTypeId,
                    name,
                    null,
                    totalDurationSeconds,
                    totalSessions,
                    metricKind == MetricKind.NONE ? null : totalMetricValue,
                    metricKind == MetricKind.NONE ? null : metricLabel
            );
        }
    }
}
