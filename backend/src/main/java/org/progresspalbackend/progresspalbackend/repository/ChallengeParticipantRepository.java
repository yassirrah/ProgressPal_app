package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.ChallengeParticipant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ChallengeParticipantRepository extends JpaRepository<ChallengeParticipant, UUID> {

    List<ChallengeParticipant> findByUserId(UUID userId);

    List<ChallengeParticipant> findByChallengeId(UUID challengeId);

    Optional<ChallengeParticipant> findByChallengeIdAndUserId(UUID challengeId, UUID userId);
}
