package org.progresspalbackend.progresspalbackend.dto.session;

/** Client-reported position inside the 2D study room (room units: 0-1000 x 0-600). */
public record RoomPresenceUpdateDto(
        Double x,
        Double y,
        String facing,
        String pose,
        String seatId,
        String emote
) {}
