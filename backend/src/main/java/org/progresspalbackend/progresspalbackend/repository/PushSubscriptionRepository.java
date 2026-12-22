package org.progresspalbackend.progresspalbackend.repository;

import org.springframework.transaction.annotation.Transactional;
import org.progresspalbackend.progresspalbackend.domain.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, UUID> {

    List<PushSubscription> findByUserId(UUID userId);

    Optional<PushSubscription> findByEndpoint(String endpoint);

    long deleteByEndpointAndUserId(String endpoint, UUID userId);

    /** Called from the delivery thread, so it opens its own transaction. */
    @Transactional
    long deleteByEndpoint(String endpoint);
}
