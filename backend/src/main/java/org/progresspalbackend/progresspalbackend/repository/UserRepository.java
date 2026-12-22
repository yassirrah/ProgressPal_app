package org.progresspalbackend.progresspalbackend.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    List<User> findTop10ByUsernameContainingIgnoreCaseOrderByUsernameAsc(String username);
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByAuthIssuerAndAuthSubject(String authIssuer, String authSubject);
    boolean existsByUsernameIgnoreCase(String username);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, UUID id);
    boolean existsByUsernameIgnoreCaseAndIdNot(String username, UUID id);

    @Query("select new org.progresspalbackend.progresspalbackend.repository.UserIdName(u.id, u.username) "
            + "from User u where u.id in :ids")
    List<UserIdName> findNamesByIds(@Param("ids") Collection<UUID> ids);

    /** The alphabetically first users outside the given ids. */
    @Query("select new org.progresspalbackend.progresspalbackend.repository.UserIdName(u.id, u.username) "
            + "from User u where u.id not in :excludedIds order by lower(u.username)")
    List<UserIdName> findNamesExcluding(@Param("excludedIds") Collection<UUID> excludedIds, Pageable pageable);
}
