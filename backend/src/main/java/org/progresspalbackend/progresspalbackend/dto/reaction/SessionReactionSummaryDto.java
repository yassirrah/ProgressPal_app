package org.progresspalbackend.progresspalbackend.dto.reaction;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record SessionReactionSummaryDto(UUID sessionId,
                                        Map<String, Long> counts,
                                        List<String> mine) {
}
