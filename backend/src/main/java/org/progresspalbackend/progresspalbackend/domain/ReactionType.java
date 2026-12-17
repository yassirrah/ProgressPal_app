package org.progresspalbackend.progresspalbackend.domain;

import java.util.List;

public enum ReactionType {
    LIKE,
    FIRE,
    CLAP,
    MUSCLE;

    /** Reactions that sit next to the like button; LIKE keeps its own endpoints and counters. */
    public static final List<ReactionType> EXTRAS = List.of(FIRE, CLAP, MUSCLE);
}
