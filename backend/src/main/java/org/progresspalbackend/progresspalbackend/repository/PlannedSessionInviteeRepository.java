package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.PlannedSessionInvitee;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlannedSessionInviteeRepository extends JpaRepository<PlannedSessionInvitee, UUID> {

    List<PlannedSessionInvitee> findByUserId(UUID userId);

    List<PlannedSessionInvitee> findByPlannedSessionId(UUID plannedSessionId);

    Optional<PlannedSessionInvitee> findByPlannedSessionIdAndUserId(UUID plannedSessionId, UUID userId);
}
