package org.progresspalbackend.progresspalbackend.dto.session;

import jakarta.validation.constraints.Size;

/** The owner's private note on a session. A null or blank note clears it. */
public record SessionNoteUpdateDto(
        @Size(max = 2000, message = "must be at most 2000 characters")
        String note
) {}
