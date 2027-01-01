package org.progresspalbackend.progresspalbackend.service;

import jakarta.annotation.Nullable;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.UUID;

/** Shared query helpers for "my sessions" listing and dashboards. */
final class SessionQuerySupport {

    private SessionQuerySupport() {
    }

    static Specification<Session> byUserId(UUID userId) {
        return (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
    }

    static void validateDateRange(@Nullable LocalDate from, @Nullable LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' must be before or equal to 'to'");
        }
    }

    static Specification<Session> buildMySessionsSpec(UUID userId,
                                                       @Nullable LocalDate from,
                                                       @Nullable LocalDate to,
                                                       ZoneId zone,
                                                       @Nullable UUID activityTypeId,
                                                       @Nullable Visibility visibility,
                                                       SessionStatusFilter statusFilter) {
        Specification<Session> spec = Specification.where(byUserId(userId));

        if (from != null) {
            Instant fromInclusive = from.atStartOfDay(zone).toInstant();
            spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("startedAt"), fromInclusive));
        }
        if (to != null) {
            Instant toExclusive = to.plusDays(1).atStartOfDay(zone).toInstant();
            spec = spec.and((root, query, cb) -> cb.lessThan(root.get("startedAt"), toExclusive));
        }
        if (activityTypeId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("activityType").get("id"), activityTypeId));
        }
        if (visibility != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("visibility"), visibility));
        }
        if (statusFilter == SessionStatusFilter.LIVE) {
            spec = spec.and((root, query, cb) -> cb.isNull(root.get("endedAt")));
        } else if (statusFilter == SessionStatusFilter.ENDED) {
            spec = spec.and((root, query, cb) -> cb.isNotNull(root.get("endedAt")));
        }

        return spec;
    }

    static SessionStatusFilter parseStatus(@Nullable String raw) {
        if (raw == null || raw.isBlank()) {
            return SessionStatusFilter.ALL;
        }
        try {
            return SessionStatusFilter.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status. Use LIVE, ENDED, or ALL");
        }
    }

    enum SessionStatusFilter {
        LIVE,
        ENDED,
        ALL
    }
}
