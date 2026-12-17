package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.domain.SessionReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface SessionReactionRepository extends JpaRepository<SessionReaction, UUID> {

    long countBySession_IdAndType(UUID sessionId, ReactionType type);

    boolean existsBySession_IdAndUser_IdAndType(UUID sessionId, UUID userId, ReactionType type);

    Optional<SessionReaction> findBySession_IdAndUser_IdAndType(UUID sessionId, UUID userId, ReactionType type);

    @Query("""
            select reaction.session.id as sessionId, count(reaction.id) as count
            from SessionReaction reaction
            where reaction.session.id in :sessionIds
              and reaction.type = :type
            group by reaction.session.id
            """)
    List<SessionAggregateCount> countBySessionIdsAndType(
            @Param("sessionIds") Collection<UUID> sessionIds,
            @Param("type") ReactionType type
    );

    @Query("""
            select reaction.session.id
            from SessionReaction reaction
            where reaction.session.id in :sessionIds
              and reaction.user.id = :userId
              and reaction.type = :type
            """)
    Set<UUID> findSessionIdsReactedByUser(
            @Param("sessionIds") Collection<UUID> sessionIds,
            @Param("userId") UUID userId,
            @Param("type") ReactionType type
    );

    /** Reactions the user gave on other people's sessions since the cutoff, grouped by session owner. */
    @Query("""
            select r.session.user.id as userId, count(r.id) as count
            from SessionReaction r
            where r.user.id = :userId and r.type = :type and r.createdAt > :cutoff
            group by r.session.user.id
            """)
    List<UserAggregateCount> countByUserGroupedBySessionOwner(@Param("userId") UUID userId,
                                                             @Param("type") ReactionType type,
                                                             @Param("cutoff") Instant cutoff);

    /** Reactions on the owner's sessions since the cutoff, grouped by reacting user. */
    @Query("""
            select r.user.id as userId, count(r.id) as count
            from SessionReaction r
            where r.session.user.id = :ownerId and r.type = :type and r.createdAt > :cutoff
            group by r.user.id
            """)
    List<UserAggregateCount> countOnOwnerSessionsGroupedByUser(@Param("ownerId") UUID ownerId,
                                                              @Param("type") ReactionType type,
                                                              @Param("cutoff") Instant cutoff);

    @Query("""
            select reaction.session.id as sessionId, reaction.type as type, count(reaction.id) as count
            from SessionReaction reaction
            where reaction.session.id in :sessionIds
              and reaction.type in :types
            group by reaction.session.id, reaction.type
            """)
    List<SessionTypeCount> countBySessionIdsAndTypes(
            @Param("sessionIds") Collection<UUID> sessionIds,
            @Param("types") Collection<ReactionType> types
    );

    @Query("""
            select reaction.session.id as sessionId, reaction.type as type
            from SessionReaction reaction
            where reaction.session.id in :sessionIds
              and reaction.user.id = :userId
              and reaction.type in :types
            """)
    List<SessionTypeUser> findReactionsByUser(
            @Param("sessionIds") Collection<UUID> sessionIds,
            @Param("userId") UUID userId,
            @Param("types") Collection<ReactionType> types
    );
}
