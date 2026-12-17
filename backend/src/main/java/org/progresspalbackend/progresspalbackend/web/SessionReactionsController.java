package org.progresspalbackend.progresspalbackend.web;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.dto.reaction.SessionReactionSummaryDto;
import org.progresspalbackend.progresspalbackend.service.SessionReactionService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.UUID;

/** Extra reactions (fire, clap, muscle) next to the like. */
@RestController
@RequestMapping("/api/sessions/{sessionId}/reactions")
@RequiredArgsConstructor
public class SessionReactionsController {

    private final SessionReactionService sessionReactionService;
    private final CurrentUser currentUser;

    @GetMapping
    public SessionReactionSummaryDto summary(Authentication authentication, @PathVariable UUID sessionId) {
        return sessionReactionService.getReactionSummary(currentUser.id(authentication), sessionId);
    }

    @PutMapping("/{type}")
    public SessionReactionSummaryDto react(Authentication authentication,
                                           @PathVariable UUID sessionId,
                                           @PathVariable String type) {
        return sessionReactionService.react(currentUser.id(authentication), sessionId, parse(type));
    }

    @DeleteMapping("/{type}")
    public SessionReactionSummaryDto unreact(Authentication authentication,
                                             @PathVariable UUID sessionId,
                                             @PathVariable String type) {
        return sessionReactionService.unreact(currentUser.id(authentication), sessionId, parse(type));
    }

    private static ReactionType parse(String raw) {
        try {
            return ReactionType.valueOf(raw.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown reaction type");
        }
    }
}
