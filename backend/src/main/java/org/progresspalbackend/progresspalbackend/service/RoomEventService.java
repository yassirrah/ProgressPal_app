package org.progresspalbackend.progresspalbackend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

/**
 * Pushes room events (presence, chat messages, membership changes) to connected clients over
 * Server-Sent Events. Clients that cannot hold a stream keep working through the polling endpoints.
 */
@Service
public class RoomEventService {

    private static final Logger log = LoggerFactory.getLogger(RoomEventService.class);
    static final long STREAM_TIMEOUT_MS = 30 * 60 * 1000L;

    private final Map<UUID, Set<SseEmitter>> bySession = new ConcurrentHashMap<>();

    private final Map<SseEmitter, UUID> owners = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID sessionId) {
        return subscribe(sessionId, null);
    }

    public SseEmitter subscribe(UUID sessionId, UUID userId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        Set<SseEmitter> emitters = bySession.computeIfAbsent(sessionId, id -> new CopyOnWriteArraySet<>());
        emitters.add(emitter);
        if (userId != null) {
            owners.put(emitter, userId);
        }
        Runnable cleanup = () -> remove(sessionId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());
        return emitter;
    }

    public void sendTo(SseEmitter emitter, UUID sessionId, String event, Object data) {
        try {
            emitter.send(SseEmitter.event().name(event).data(data));
        } catch (IOException | IllegalStateException e) {
            remove(sessionId, emitter);
        }
    }

    public void publish(UUID sessionId, String event, Object data) {
        Set<SseEmitter> emitters = bySession.get(sessionId);
        if (emitters == null) {
            return;
        }
        for (SseEmitter emitter : emitters) {
            sendTo(emitter, sessionId, event, data);
        }
    }

    /** Ends every stream of a session, e.g. when the session stops. */
    public void close(UUID sessionId) {
        Set<SseEmitter> emitters = bySession.remove(sessionId);
        if (emitters != null) {
            emitters.forEach(emitter -> {
                owners.remove(emitter);
                emitter.complete();
            });
        }
    }

    /** Closes the streams one user holds on a room, e.g. after they were removed by the host. */
    public void disconnectUser(UUID sessionId, UUID userId) {
        Set<SseEmitter> emitters = bySession.get(sessionId);
        if (emitters == null) {
            return;
        }
        for (SseEmitter emitter : emitters) {
            if (userId.equals(owners.get(emitter))) {
                remove(sessionId, emitter);
                emitter.complete();
            }
        }
    }

    public int subscriberCount(UUID sessionId) {
        Set<SseEmitter> emitters = bySession.get(sessionId);
        return emitters == null ? 0 : emitters.size();
    }

    @Scheduled(fixedDelay = 20_000)
    void keepAlive() {
        bySession.forEach((sessionId, emitters) -> {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().comment("keepalive"));
                } catch (IOException | IllegalStateException e) {
                    remove(sessionId, emitter);
                }
            }
        });
    }

    private void remove(UUID sessionId, SseEmitter emitter) {
        Set<SseEmitter> emitters = bySession.get(sessionId);
        if (emitters == null) {
            return;
        }
        emitters.remove(emitter);
        owners.remove(emitter);
        if (emitters.isEmpty()) {
            bySession.remove(sessionId, emitters);
        }
        log.trace("room stream removed for session {}", sessionId);
    }
}
