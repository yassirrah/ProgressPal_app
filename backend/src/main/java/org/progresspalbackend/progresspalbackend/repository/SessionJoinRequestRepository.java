package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequest;
import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequestStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SessionJoinRequestRepository extends JpaRepository<SessionJoinRequest, UUID> {

    @Query("""
            select r.session.id as sessionId, count(r) as count
            from SessionJoinRequest r
            where r.session.id in :sessionIds and r.status = :status
            group by r.session.id
            """)
    List<SessionAggregateCount> countBySessionIdsAndStatus(@Param("sessionIds") Collection<UUID> sessionIds,
                                                           @Param("status") SessionJoinRequestStatus status);

    boolean existsBySession_IdAndRequester_Id(UUID sessionId, UUID requesterId);

    boolean existsBySession_IdAndRequester_IdAndStatus(UUID sessionId, UUID requesterId, SessionJoinRequestStatus status);

    Optional<SessionJoinRequest> findBySession_IdAndRequester_Id(UUID sessionId, UUID requesterId);

    /** Row lock: serialises concurrent enter/leave calls of one participant. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from SessionJoinRequest r where r.session.id = :sessionId and r.requester.id = :requesterId")
    Optional<SessionJoinRequest> findForUpdateBySessionAndRequester(@Param("sessionId") UUID sessionId,
                                                                    @Param("requesterId") UUID requesterId);

    Optional<SessionJoinRequest> findByIdAndSession_Id(UUID id, UUID sessionId);

    List<SessionJoinRequest> findAllByRequester_IdOrderByCreatedAtDesc(UUID requesterId);

    List<SessionJoinRequest> findAllBySession_IdAndStatusOrderByCreatedAtDesc(UUID sessionId, SessionJoinRequestStatus status);

    List<SessionJoinRequest> findAllBySession_IdAndStatusOrderByCreatedAtAsc(UUID sessionId, SessionJoinRequestStatus status);
}
