package org.progresspalbackend.progresspalbackend.repository;


import org.progresspalbackend.progresspalbackend.domain.Friendship;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface FriendRepository extends JpaRepository<Friendship, UUID> {

    List<Friendship> findAllByUser_Id(UUID UserId);
    List<Friendship> findAllByFriend_Id(UUID friendId);

    /** Ids of everyone the user is friends with, whichever side of the row they are on. */
    @Query("""
            select case when f.user.id = :userId then f.friend.id else f.user.id end
            from Friendship f
            where f.user.id = :userId or f.friend.id = :userId
            """)
    List<UUID> findFriendIds(@Param("userId") UUID userId);

    /** Friendship rows touching any of the given users, as id pairs. */
    @Query("""
            select f.user.id as userId, f.friend.id as friendId
            from Friendship f
            where f.user.id in :userIds or f.friend.id in :userIds
            """)
    List<FriendshipPair> findPairsTouching(@Param("userIds") Collection<UUID> userIds);

    boolean existsByUser_IdAndFriend_Id(UUID userId, UUID friendId);

    Friendship findByUser_IdAndFriend_Id(UUID userId, UUID friendId);
}
