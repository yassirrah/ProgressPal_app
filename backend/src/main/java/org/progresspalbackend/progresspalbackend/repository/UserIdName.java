package org.progresspalbackend.progresspalbackend.repository;

import java.util.UUID;

/** Just enough of a user to rank them, without loading the whole record. */
public record UserIdName(UUID id, String username) {
}
