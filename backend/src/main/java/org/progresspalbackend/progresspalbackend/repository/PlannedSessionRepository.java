package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.PlannedSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface PlannedSessionRepository extends JpaRepository<PlannedSession, UUID> {

    List<PlannedSession> findByHostIdAndScheduledAtAfter(UUID hostId, Instant after);

    List<PlannedSession> findByRemindedAtIsNullAndScheduledAtBetween(Instant from, Instant to);
}
