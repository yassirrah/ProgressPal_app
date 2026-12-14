package org.progresspalbackend.progresspalbackend.service;

import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomUserDto;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Ephemeral, in-memory presence for the 2D study room. Positions are not persisted:
 * an entry disappears when it is older than {@link #TTL_SECONDS} or when the session ends.
 */
@Service
public class RoomPresenceService {

    static final double MAX_X = 1000;
    static final double MAX_Y = 600;
    static final long TTL_SECONDS = 15;
    private static final Set<String> FACINGS = Set.of("up", "down", "left", "right");
    private static final Set<String> EMOTES = Set.of("wave", "coffee", "idea", "sleepy", "cheer");
    private static final Set<String> POSES = Set.of("idle", "walk", "sit");

    private final Map<UUID, Map<UUID, RoomPresenceDto>> bySession = new ConcurrentHashMap<>();
    private final Clock clock = Clock.systemUTC();

    public List<RoomPresenceDto> update(UUID sessionId, RoomUserDto user, RoomPresenceUpdateDto body) {
        Map<UUID, RoomPresenceDto> room = bySession.computeIfAbsent(sessionId, id -> new ConcurrentHashMap<>());
        if (body != null && body.x() != null && body.y() != null) {
            RoomPresenceDto previous = room.get(user.id());
            boolean newEmote = body.emote() != null && EMOTES.contains(body.emote());
            String emote = newEmote ? body.emote() : previous != null ? previous.emote() : null;
            Instant emoteAt = newEmote ? clock.instant() : previous != null ? previous.emoteAt() : null;
            room.put(user.id(), new RoomPresenceDto(
                    user.id(),
                    user.username(),
                    user.profileImage(),
                    clamp(body.x(), MAX_X),
                    clamp(body.y(), MAX_Y),
                    body.facing() != null && FACINGS.contains(body.facing()) ? body.facing() : "down",
                    body.pose() != null && POSES.contains(body.pose()) ? body.pose() : "idle",
                    sanitizeSeat(body.seatId()),
                    clock.instant(),
                    emote,
                    emoteAt
            ));
        }
        return list(sessionId);
    }

    public List<RoomPresenceDto> list(UUID sessionId) {
        Map<UUID, RoomPresenceDto> room = bySession.get(sessionId);
        if (room == null) {
            return List.of();
        }
        Instant cutoff = clock.instant().minusSeconds(TTL_SECONDS);
        room.values().removeIf(p -> p.updatedAt().isBefore(cutoff));
        if (room.isEmpty()) {
            bySession.remove(sessionId, room);
            return List.of();
        }
        return room.values().stream().sorted(Comparator.comparing(RoomPresenceDto::userId)).toList();
    }

    public void leave(UUID sessionId, UUID userId) {
        Map<UUID, RoomPresenceDto> room = bySession.get(sessionId);
        if (room != null) {
            room.remove(userId);
        }
    }

    private static double clamp(double value, double max) {
        if (Double.isNaN(value)) {
            return 0;
        }
        return Math.max(0, Math.min(max, value));
    }

    private static String sanitizeSeat(String seatId) {
        if (seatId == null || seatId.isBlank() || seatId.length() > 32 || !seatId.matches("[a-zA-Z0-9_-]+")) {
            return null;
        }
        return seatId;
    }
}
