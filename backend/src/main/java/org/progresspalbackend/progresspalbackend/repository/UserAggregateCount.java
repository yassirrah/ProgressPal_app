package org.progresspalbackend.progresspalbackend.repository;

import java.util.UUID;

/** Projection for "count of rows per user" aggregate queries. */
public interface UserAggregateCount {

    UUID getUserId();

    long getCount();
}
