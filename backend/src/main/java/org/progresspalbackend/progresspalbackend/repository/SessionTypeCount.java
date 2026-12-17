package org.progresspalbackend.progresspalbackend.repository;

import org.progresspalbackend.progresspalbackend.domain.ReactionType;

import java.util.UUID;

public interface SessionTypeCount {
    UUID getSessionId();

    ReactionType getType();

    long getCount();
}
