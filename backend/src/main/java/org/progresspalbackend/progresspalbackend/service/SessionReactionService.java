package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.SessionReaction;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.reaction.SessionLikeSummaryDto;
import org.progresspalbackend.progresspalbackend.dto.reaction.SessionReactionSummaryDto;
import org.progresspalbackend.progresspalbackend.repository.SessionReactionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SessionReactionService {

    private final SessionReactionRepository sessionReactionRepository;
    private final SessionAccessService sessionAccessService;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public SessionLikeSummaryDto getLikesSummary(UUID actorUserId, UUID sessionId) {
        sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        long count = sessionReactionRepository.countBySession_IdAndType(sessionId, ReactionType.LIKE);
        boolean likedByMe = sessionReactionRepository.existsBySession_IdAndUser_IdAndType(
                sessionId,
                actorUserId,
                ReactionType.LIKE
        );
        return new SessionLikeSummaryDto(sessionId, count, likedByMe);
    }

    public SessionLikeSummaryDto like(UUID actorUserId, UUID sessionId) {
        Session session = sessionAccessService.requireVisibleSession(actorUserId, sessionId);

        boolean alreadyLiked = sessionReactionRepository.existsBySession_IdAndUser_IdAndType(
                sessionId,
                actorUserId,
                ReactionType.LIKE
        );
        if (alreadyLiked) {
            return getLikesSummary(actorUserId, sessionId);
        }

        User actor = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        SessionReaction reaction = new SessionReaction();
        reaction.setSession(session);
        reaction.setUser(actor);
        reaction.setType(ReactionType.LIKE);
        reaction.setCreatedAt(Instant.now());

        SessionReaction saved = sessionReactionRepository.save(reaction);
        notificationService.notifySessionLike(session.getUser(), actor, saved.getId());

        return getLikesSummary(actorUserId, sessionId);
    }

    public SessionLikeSummaryDto unlike(UUID actorUserId, UUID sessionId) {
        sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        sessionReactionRepository.findBySession_IdAndUser_IdAndType(sessionId, actorUserId, ReactionType.LIKE)
                .ifPresent(sessionReactionRepository::delete);
        return getLikesSummary(actorUserId, sessionId);
    }

    public SessionReactionSummaryDto getReactionSummary(UUID actorUserId, UUID sessionId) {
        sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        Map<String, Long> counts = new LinkedHashMap<>();
        ReactionType.EXTRAS.forEach(type -> counts.put(type.name(), 0L));
        sessionReactionRepository.countBySessionIdsAndTypes(List.of(sessionId), ReactionType.EXTRAS)
                .forEach(row -> counts.put(row.getType().name(), row.getCount()));
        List<String> mine = sessionReactionRepository
                .findReactionsByUser(List.of(sessionId), actorUserId, ReactionType.EXTRAS).stream()
                .map(row -> row.getType().name())
                .toList();
        return new SessionReactionSummaryDto(sessionId, counts, mine);
    }

    public SessionReactionSummaryDto react(UUID actorUserId, UUID sessionId, ReactionType type) {
        requireExtra(type);
        Session session = sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        if (!sessionReactionRepository.existsBySession_IdAndUser_IdAndType(sessionId, actorUserId, type)) {
            User actor = userRepository.findById(actorUserId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
            SessionReaction reaction = new SessionReaction();
            reaction.setSession(session);
            reaction.setUser(actor);
            reaction.setType(type);
            reaction.setCreatedAt(Instant.now());
            SessionReaction saved = sessionReactionRepository.save(reaction);
            if (!session.getUser().getId().equals(actorUserId)) {
                notificationService.notifySessionReaction(session.getUser(), actor, saved.getId(), glyph(type));
            }
        }
        return getReactionSummary(actorUserId, sessionId);
    }

    public SessionReactionSummaryDto unreact(UUID actorUserId, UUID sessionId, ReactionType type) {
        requireExtra(type);
        sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        sessionReactionRepository.findBySession_IdAndUser_IdAndType(sessionId, actorUserId, type)
                .ifPresent(sessionReactionRepository::delete);
        return getReactionSummary(actorUserId, sessionId);
    }

    private static void requireExtra(ReactionType type) {
        if (!ReactionType.EXTRAS.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use /likes for likes");
        }
    }

    private static String glyph(ReactionType type) {
        return switch (type) {
            case FIRE -> "\uD83D\uDD25";
            case CLAP -> "\uD83D\uDC4F";
            case MUSCLE -> "\uD83D\uDCAA";
            default -> "";
        };
    }
}
