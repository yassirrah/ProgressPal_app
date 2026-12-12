package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.SessionComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SessionCommentRepository extends JpaRepository<SessionComment, UUID> {

    List<SessionComment> findAllBySession_IdOrderByCreatedAtDesc(UUID sessionId);

    Optional<SessionComment> findByIdAndSession_Id(UUID id, UUID sessionId);

    @Query("""
            select comment.session.id as sessionId, count(comment.id) as count
            from SessionComment comment
            where comment.session.id in :sessionIds
            group by comment.session.id
            """)
    List<SessionAggregateCount> countBySessionIds(@Param("sessionIds") Collection<UUID> sessionIds);

    /** Comments the author wrote on other people's sessions since the cutoff, grouped by session owner. */
    @Query("""
            select c.session.user.id as userId, count(c.id) as count
            from SessionComment c
            where c.author.id = :authorId and c.createdAt > :cutoff
            group by c.session.user.id
            """)
    List<UserAggregateCount> countByAuthorGroupedBySessionOwner(@Param("authorId") UUID authorId,
                                                               @Param("cutoff") Instant cutoff);

    /** Comments on the owner's sessions since the cutoff, grouped by author. */
    @Query("""
            select c.author.id as userId, count(c.id) as count
            from SessionComment c
            where c.session.user.id = :ownerId and c.createdAt > :cutoff
            group by c.author.id
            """)
    List<UserAggregateCount> countOnOwnerSessionsGroupedByAuthor(@Param("ownerId") UUID ownerId,
                                                                @Param("cutoff") Instant cutoff);
}
