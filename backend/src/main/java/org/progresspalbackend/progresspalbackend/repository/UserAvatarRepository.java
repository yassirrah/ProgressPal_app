package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.UserAvatar;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface UserAvatarRepository extends JpaRepository<UserAvatar, UUID> {

    /** A bulk delete runs at once, so a replacement can be inserted for the same user afterwards. */
    @Modifying
    @Query("delete from UserAvatar a where a.userId = :userId")
    void deleteByUserId(@Param("userId") UUID userId);
}
