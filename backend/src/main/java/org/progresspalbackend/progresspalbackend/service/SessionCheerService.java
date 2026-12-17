package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** A one-tap cheer for a friend's live session: notifies the owner and pops an emote in their room. */
@Service
@RequiredArgsConstructor
public class SessionCheerService {

    static final Duration COOLDOWN = Duration.ofSeconds(30);

    private final SessionAccessService sessionAccessService;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RoomEventService roomEventService;
    private final Clock clock = Clock.systemUTC();
    private final Map<String, Instant> lastCheer = new ConcurrentHashMap<>();

    public void cheer(UUID actorUserId, UUID sessionId) {
        Session session = sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        if (session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot cheer your own session");
        }
        if (!session.isLive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session is not live");
        }

        Instant now = clock.instant();
        Instant cutoff = now.minus(COOLDOWN);
        lastCheer.values().removeIf(at -> at.isBefore(cutoff));
        if (lastCheer.putIfAbsent(actorUserId + ":" + sessionId, now) != null) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You just cheered. Try again in a moment.");
        }

        User actor = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        notificationService.notifySessionCheer(session.getUser(), actor, sessionId);
        roomEventService.publish(sessionId, "cheer", Map.of(
                "userId", actor.getId(),
                "username", actor.getUsername(),
                "hostId", session.getUser().getId()
        ));
    }
}
