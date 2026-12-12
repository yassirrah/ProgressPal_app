package org.progresspalbackend.progresspalbackend.repository;

import java.time.Instant;
import java.util.UUID;

/** Projection: a user's most recent session start for one activity type. */
public interface UserActivityTypeActivity {

    UUID getUserId();

    UUID getActivityTypeId();

    Instant getLastStartedAt();
}
