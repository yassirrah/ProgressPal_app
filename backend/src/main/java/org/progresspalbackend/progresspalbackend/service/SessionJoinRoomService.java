package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequest;
import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequestStatus;
import org.progresspalbackend.progresspalbackend.domain.SessionRoomMessage;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.session.JoinRequestDecision;
import org.progresspalbackend.progresspalbackend.dto.session.MyJoinRequestDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomEnterDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomMessageCreateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomMessageDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomStateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomUserDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionJoinRequestDto;
import org.progresspalbackend.progresspalbackend.repository.SessionJoinRequestRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRoomMessageRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SessionJoinRoomService {

    private final SessionRepository sessionRepository;
    private final SessionAccessService sessionAccessService;
    private final SessionJoinRequestRepository sessionJoinRequestRepository;
    private final SessionRoomMessageRepository sessionRoomMessageRepository;
    private final UserRepository userRepository;
    private final RoomPresenceService roomPresenceService;
    private final RoomEventService roomEventService;
    private final NotificationService notificationService;
    private final SessionService sessionService;

    @Transactional
    public SessionJoinRequestDto createJoinRequest(UUID actorUserId, UUID sessionId) {
        Session session = sessionAccessService.requireVisibleSession(actorUserId, sessionId);
        if (session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot request to join your own session");
        }
        requireLive(session);

        if (sessionJoinRequestRepository.existsBySession_IdAndRequester_Id(sessionId, actorUserId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Join request already exists for this session");
        }

        User requester = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        SessionJoinRequest request = new SessionJoinRequest();
        request.setSession(session);
        request.setRequester(requester);
        request.setStatus(SessionJoinRequestStatus.PENDING);
        request.setCreatedAt(Instant.now());

        try {
            SessionJoinRequest savedRequest = sessionJoinRequestRepository.save(request);
            notificationService.notifySessionJoinRequestReceived(session.getUser(), requester, sessionId);
            return toSessionJoinRequestDto(savedRequest);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Join request already exists for this session");
        }
    }

    @Transactional(readOnly = true)
    public List<MyJoinRequestDto> listOutgoing(UUID actorUserId,
                                               SessionJoinRequestStatus status,
                                               boolean liveOnly) {
        return sessionJoinRequestRepository.findAllByRequester_IdOrderByCreatedAtDesc(actorUserId)
                .stream()
                .filter(request -> status == null || request.getStatus() == status)
                .filter(request -> !liveOnly || request.getSession().getEndedAt() == null)
                .map(this::toMyJoinRequestDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SessionJoinRequestDto> listIncoming(UUID actorUserId, UUID sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        requireHost(session, actorUserId);
        requireLive(session);

        return sessionJoinRequestRepository.findAllBySession_IdAndStatusOrderByCreatedAtDesc(
                        sessionId,
                        SessionJoinRequestStatus.PENDING
                ).stream()
                .map(this::toSessionJoinRequestDto)
                .toList();
    }

    @Transactional
    public SessionJoinRequestDto decide(UUID actorUserId,
                                        UUID sessionId,
                                        UUID requestId,
                                        JoinRequestDecision decision) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        requireHost(session, actorUserId);
        requireLive(session);

        SessionJoinRequest request = sessionJoinRequestRepository.findByIdAndSession_Id(requestId, sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Join request not found"));

        if (request.getStatus() != SessionJoinRequestStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Join request already decided");
        }

        request.setStatus(decision == JoinRequestDecision.ACCEPT
                ? SessionJoinRequestStatus.ACCEPTED
                : SessionJoinRequestStatus.REJECTED);
        request.setRespondedAt(Instant.now());
        SessionJoinRequest savedRequest = sessionJoinRequestRepository.save(request);
        notificationService.markSessionJoinRequestReceivedAsRead(
                session.getUser(),
                savedRequest.getRequester(),
                session.getId()
        );
        if (decision == JoinRequestDecision.ACCEPT) {
            notificationService.notifySessionJoinRequestAccepted(
                    savedRequest.getRequester(),
                    session.getUser(),
                    session.getId()
            );
        }
        if (decision == JoinRequestDecision.ACCEPT) {
            roomEventService.publish(sessionId, "state", Map.of("reason", "participant-accepted"));
        }
        return toSessionJoinRequestDto(savedRequest);
    }

    /**
     * Called when an accepted participant enters the room. Starts a private session linked to the
     * host's so their study time counts; it ends when they leave, are removed or the host stops.
     * Safe to call again: an existing linked session is reused. A participant who is already in
     * another live session of their own still enters the room, without a linked session.
     */
    @Transactional
    public RoomEnterDto enter(UUID actorUserId, UUID sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        requireLive(session);
        if (session.getUser().getId().equals(actorUserId)) {
            return new RoomEnterDto(sessionId, null, false);
        }

        SessionJoinRequest request = sessionJoinRequestRepository
                .findForUpdateBySessionAndRequester(sessionId, actorUserId)
                .filter(r -> r.getStatus() == SessionJoinRequestStatus.ACCEPTED
                        || r.getStatus() == SessionJoinRequestStatus.LEFT)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot access this room"));

        boolean joined = request.getStatus() == SessionJoinRequestStatus.LEFT;
        if (joined) {
            request.setStatus(SessionJoinRequestStatus.ACCEPTED);
            sessionJoinRequestRepository.save(request);
        }

        Session linked = sessionRepository
                .findFirstByUser_IdAndHostSession_IdAndEndedAtIsNull(actorUserId, sessionId)
                .orElse(null);
        if (linked == null && !sessionRepository.existsByUser_IdAndEndedAtIsNull(actorUserId)) {
            linked = sessionService.startLinkedSession(request.getRequester(), session);
            joined = true;
        }

        if (joined) {
            notificationService.notifySessionParticipantJoined(session.getUser(), request.getRequester(), sessionId);
            roomEventService.publish(sessionId, "joined", toRoomUserDto(request.getRequester()));
            roomEventService.publish(sessionId, "state", Map.of("reason", "participant-joined"));
        }
        return new RoomEnterDto(sessionId, linked != null ? linked.getId() : null, joined);
    }

    /** A participant leaves: their linked session ends and they disappear from the room. */
    @Transactional
    public void leave(UUID actorUserId, UUID sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        if (session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The host ends the session instead of leaving it");
        }
        SessionJoinRequest request = sessionJoinRequestRepository
                .findForUpdateBySessionAndRequester(sessionId, actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot access this room"));
        if (request.getStatus() != SessionJoinRequestStatus.ACCEPTED) {
            // Already left, removed or never admitted: leaving again changes nothing.
            return;
        }
        request.setStatus(SessionJoinRequestStatus.LEFT);
        sessionJoinRequestRepository.save(request);
        removeFromRoom(session, actorUserId, "left");
    }

    /** The host removes a participant: they lose access and their linked session ends. */
    @Transactional
    public void kick(UUID actorUserId, UUID sessionId, UUID participantId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        requireHost(session, actorUserId);
        requireLive(session);
        SessionJoinRequest request = sessionJoinRequestRepository
                .findForUpdateBySessionAndRequester(sessionId, participantId)
                .filter(r -> r.getStatus() == SessionJoinRequestStatus.ACCEPTED
                        || r.getStatus() == SessionJoinRequestStatus.LEFT)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Participant not found"));
        request.setStatus(SessionJoinRequestStatus.KICKED);
        sessionJoinRequestRepository.save(request);
        removeFromRoom(session, participantId, "kicked");
        roomEventService.disconnectUser(sessionId, participantId);
    }

    private void removeFromRoom(Session session, UUID userId, String reason) {
        UUID sessionId = session.getId();
        sessionRepository.findAllByUser_IdAndHostSession_IdAndEndedAtIsNull(userId, sessionId)
                .forEach(linked -> sessionService.endLinkedSession(linked, Instant.now()));
        roomPresenceService.leave(sessionId, userId);
        roomEventService.publish(sessionId, reason, Map.of("userId", userId));
        roomEventService.publish(sessionId, "presence", roomPresenceService.list(sessionId));
        roomEventService.publish(sessionId, "state", Map.of("reason", "participant-" + reason));
    }

    @Transactional(readOnly = true)
    public RoomStateDto roomState(UUID actorUserId, UUID sessionId) {
        Session session = requireRoomMemberOnLiveSession(actorUserId, sessionId);
        List<RoomUserDto> participants = sessionJoinRequestRepository
                .findAllBySession_IdAndStatusOrderByCreatedAtAsc(sessionId, SessionJoinRequestStatus.ACCEPTED)
                .stream()
                .map(SessionJoinRequest::getRequester)
                .filter(user -> !user.getId().equals(session.getUser().getId()))
                .map(this::toRoomUserDto)
                .toList();

        return new RoomStateDto(
                session.getId(),
                toRoomUserDto(session.getUser()),
                participants,
                true,
                session.getActivityType() != null ? session.getActivityType().getName() : null,
                session.getStartedAt(),
                session.getPausedAt(),
                session.getPausedDurationSeconds() != null ? session.getPausedDurationSeconds() : 0L
        );
    }

    @Transactional(readOnly = true)
    public List<RoomPresenceDto> roomPresence(UUID actorUserId, UUID sessionId, RoomPresenceUpdateDto body) {
        requireRoomMemberOnLiveSession(actorUserId, sessionId);
        User actor = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (body == null) {
            return roomPresenceService.list(sessionId);
        }
        List<RoomPresenceDto> presence = roomPresenceService.update(sessionId, toRoomUserDto(actor), body);
        roomEventService.publish(sessionId, "presence", presence);
        return presence;
    }

    /** Opens a push stream for a room member; the current presence is sent right away. */
    @Transactional(readOnly = true)
    public SseEmitter openRoomStream(UUID actorUserId, UUID sessionId) {
        requireRoomMemberOnLiveSession(actorUserId, sessionId);
        SseEmitter emitter = roomEventService.subscribe(sessionId, actorUserId);
        roomEventService.sendTo(emitter, sessionId, "presence", roomPresenceService.list(sessionId));
        return emitter;
    }

    @Transactional(readOnly = true)
    public Page<RoomMessageDto> listRoomMessages(UUID actorUserId, UUID sessionId, Pageable pageable) {
        requireRoomMemberOnLiveSession(actorUserId, sessionId);
        return sessionRoomMessageRepository.findAllBySession_Id(sessionId, pageable)
                .map(this::toRoomMessageDto);
    }

    @Transactional
    public RoomMessageDto createRoomMessage(UUID actorUserId, UUID sessionId, RoomMessageCreateDto body) {
        Session session = requireRoomMemberOnLiveSession(actorUserId, sessionId);
        if (body == null || body.content() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "content is required");
        }
        String trimmed = body.content().trim();
        if (trimmed.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "content must not be blank");
        }
        if (trimmed.length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "content must be at most 1000 characters");
        }

        User sender = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        SessionRoomMessage message = new SessionRoomMessage();
        message.setSession(session);
        message.setSender(sender);
        message.setContent(trimmed);
        message.setCreatedAt(Instant.now());
        SessionRoomMessage savedMessage = sessionRoomMessageRepository.save(message);
        if (!session.getUser().getId().equals(actorUserId)) {
            notificationService.notifySessionRoomMessageReceived(session.getUser(), sender, session.getId());
        }
        RoomMessageDto messageDto = toRoomMessageDto(savedMessage);
        roomEventService.publish(sessionId, "message", messageDto);
        return messageDto;
    }

    private Session requireRoomMemberOnLiveSession(UUID actorUserId, UUID sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        requireLive(session);

        if (session.getUser().getId().equals(actorUserId)) {
            return session;
        }
        if (sessionJoinRequestRepository.existsBySession_IdAndRequester_IdAndStatus(
                sessionId, actorUserId, SessionJoinRequestStatus.ACCEPTED
        )) {
            return session;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot access this room");
    }

    private void requireHost(Session session, UUID actorUserId) {
        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only host can perform this action");
        }
    }

    private void requireLive(Session session) {
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session is not live");
        }
    }

    private SessionJoinRequestDto toSessionJoinRequestDto(SessionJoinRequest request) {
        return new SessionJoinRequestDto(
                request.getId(),
                request.getSession().getId(),
                request.getRequester().getId(),
                request.getRequester().getUsername(),
                request.getStatus(),
                request.getCreatedAt(),
                request.getRespondedAt()
        );
    }

    private MyJoinRequestDto toMyJoinRequestDto(SessionJoinRequest request) {
        return new MyJoinRequestDto(
                request.getId(),
                request.getSession().getId(),
                request.getSession().getUser().getId(),
                request.getStatus(),
                request.getCreatedAt(),
                request.getRespondedAt()
        );
    }

    private RoomUserDto toRoomUserDto(User user) {
        return new RoomUserDto(
                user.getId(),
                user.getUsername(),
                user.getProfileImage()
        );
    }

    private RoomMessageDto toRoomMessageDto(SessionRoomMessage message) {
        User sender = message.getSender();
        return new RoomMessageDto(
                message.getId(),
                message.getSession().getId(),
                sender.getId(),
                sender.getUsername(),
                sender.getProfileImage(),
                message.getContent(),
                message.getCreatedAt()
        );
    }
}
