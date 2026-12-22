package org.progresspalbackend.progresspalbackend.repository;


import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SessionRepository extends JpaRepository<Session, UUID>, JpaSpecificationExecutor<Session> {

    // examples of useful custom finders  (optional)
    Page<Session> findByUserIdOrderByStartedAtDesc(UUID userId, Pageable pageable);
    Page<Session> findByUserIdAndVisibilityOrderByStartedAtDesc(UUID userId, Visibility visibility, Pageable pageable);
    Page<Session> findByUserIdAndVisibilityInOrderByStartedAtDesc(UUID userId, List<Visibility> visibilities, Pageable pageable);
    List<Session> findByUserId(UUID userId);

    @Query("select s.startedAt from Session s where s.user.id = :userId and s.startedAt >= :from")
    List<Instant> findStartTimesSince(@Param("userId") UUID userId, @Param("from") Instant from);

    /**
     * Sessions that count towards a challenge. Private ones are left out, except the ones recorded for
     * time in someone else's room: those are stored as private, but the room itself never is.
     */
    @Query("""
            select s from Session s
            where s.user.id in :userIds
              and s.startedAt >= :from and s.startedAt < :to
              and (s.visibility <> :hidden or s.hostSession is not null)
            """)
    List<Session> findForChallenge(@Param("userIds") Collection<UUID> userIds,
                                   @Param("from") Instant from,
                                   @Param("to") Instant to,
                                   @Param("hidden") Visibility hidden);
    @Query("""
            select s.user.id as userId, s.activityType.id as activityTypeId, max(s.startedAt) as lastStartedAt
            from Session s
            where s.startedAt > :startedAt
            group by s.user.id, s.activityType.id
            """)
    List<UserActivityTypeActivity> findActivityTypesStartedAfter(@Param("startedAt") Instant startedAt);
    List<Session> findByUserIdAndVisibilityIn(UUID userId, List<Visibility> visibilities);
    List<Session> findByActivityTypeId(UUID activityTypeId);
    boolean existsByActivityType_Id(UUID activityTypeId);
    boolean existsByUser_IdAndEndedAtIsNull(UUID userId);

    @EntityGraph(attributePaths = {"user", "activityType"})
    Page<Session> findByVisibilityOrderByStartedAtDesc(Visibility visibility, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "activityType"})
    Page<Session> findByUser_IdInAndVisibilityOrderByStartedAtDesc(List<UUID> userIds, Visibility visibility, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "activityType"})
    Page<Session> findByUser_IdInAndVisibilityInOrderByStartedAtDesc(List<UUID> userIds, List<Visibility> visibilities, Pageable pageable);

    Optional<Session> findFirstByUser_IdAndEndedAtIsNullOrderByStartedAtDesc(UUID userId);
    List<Session> findAllByEndedAtIsNullAndPausedAtIsNull();

    List<Session> findAllByHostSession_IdAndEndedAtIsNull(UUID hostSessionId);

    List<Session> findAllByUser_IdAndHostSession_IdAndEndedAtIsNull(UUID userId, UUID hostSessionId);

    Optional<Session> findFirstByUser_IdAndHostSession_IdAndEndedAtIsNull(UUID userId, UUID hostSessionId);

}
