package org.progresspalbackend.progresspalbackend.repository;

import java.util.UUID;

/** Projection of a friendship row as its two user ids, without loading the users. */
public interface FriendshipPair {

    UUID getUserId();

    UUID getFriendId();
}
