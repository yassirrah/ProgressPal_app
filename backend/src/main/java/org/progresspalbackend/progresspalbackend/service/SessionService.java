package org.progresspalbackend.progresspalbackend.service;

import jakarta.annotation.Nullable;
import jakarta.transaction.Transactional;
import org.progresspalbackend.progresspalbackend.repository.SessionJoinRequestRepository;
import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequestStatus;
import lombok.RequiredArgsConstructor;


import org.progresspalbackend.progresspalbackend.config.SessionFreshnessProperties;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
import org.progresspalbackend.progresspalbackend.domain.GoalType;
import org.progresspalbackend.progresspalbackend.domain.MetricKind;
import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.domain.Session;

import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.progresspalbackend.progresspalbackend.dto.feed.FeedSessionDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionCreateDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionGoalUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionProgressDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionStopDto;
import org.progresspalbackend.progresspalbackend.mapper.SessionMapper;
import org.progresspalbackend.progresspalbackend.repository.ActivityTypeRepository;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionAggregateCount;
import org.progresspalbackend.progresspalbackend.repository.SessionCommentRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionReactionRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SessionService {

    private final SessionRepository sessionRepo;
    private final UserRepository userRepo;
    private final ActivityTypeRepository typeRepo;
    private final FriendRepository friendRepository;
    private final SessionMapper mapper;
    private final RoomEventService roomEventService;
    private final ActivityTypeRepository activityTypeRepository;
    private final NotificationService notificationService;
    private final SessionFreshnessProperties sessionFreshnessProperties;
    private final SessionReactionRepository sessionReactionRepository;
    private final SessionCommentRepository sessionCommentRepository;
    private final SessionJoinRequestRepository sessionJoinRequestRepository;

    public SessionDto create(SessionCreateDto dto, UUID userId) {
        if(dto.activityTypeId() == null){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "activityTypeId cannot be null");
        }
        Session entity = mapper.toEntity(dto);

        User user = userRepo.findById(userId).
                orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        ActivityType activityType = activityTypeRepository.findById(dto.activityTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ActivityType not found"));


        if(sessionRepo.existsByUser_IdAndEndedAtIsNull(userId)){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User already has a live session");
        }

        entity.setUser(user);
        entity.setActivityType(activityType);
        validateAndApplyGoal(entity, dto.goalType(), dto.goalTarget(), dto.goalNote());
        Instant now = Instant.now();
        entity.setStartedAt(now);
        entity.setPausedAt(null);
        entity.setPausedDurationSeconds(0L);
        entity.setLastSentHeartBeat(now);
        Session saved = sessionRepo.save(entity);
        notifyFriendsAboutSessionStart(saved, user, dto.notifyFriends());
        return toSessionDtoWithSocial(saved, userId);
    }

    @Transactional
    public SessionDto updateGoal(UUID id, UUID actorUserId, SessionGoalUpdateDto goalDto) {
        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot edit another user's session goal");
        }

        validateAndApplyGoal(session, goalDto.goalType(), goalDto.goalTarget(), goalDto.goalNote());
        return toSessionDtoWithSocial(sessionRepo.save(session), actorUserId);
    }

    /** Saves the owner's private note. Allowed after the session ends, for the closing reflection. */
    @Transactional
    public void updateNote(UUID id, UUID actorUserId, String note) {
        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot edit another user's session note");
        }

        session.setDescription(note == null || note.isBlank() ? null : note.strip());
        sessionRepo.save(session);
    }

    @Transactional
    public SessionDto updateProgress(UUID id, UUID actorUserId, SessionProgressDto body) {
        if (body == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricCurrentValue is required");
        }
        if (body.metricCurrentValue() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricCurrentValue is required");
        }

        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot edit another user's live progress");
        }
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot update progress for a stopped session");
        }
        if (session.getPausedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot update progress while session is paused");
        }

        validateLiveMetricProgress(session.getActivityType(), body.metricCurrentValue());
        session.setMetricCurrentValue(body.metricCurrentValue());
        return toSessionDtoWithSocial(sessionRepo.save(session), actorUserId);
    }

    @Transactional
    public SessionDto pause(UUID id, UUID actorUserId) {
        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot pause another user's session");
        }
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already stopped");
        }
        if (session.getPausedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already paused");
        }

        session.setPausedAt(Instant.now());
        return toSessionDtoWithSocial(sessionRepo.save(session), actorUserId);
    }

    @Transactional
    public SessionDto resume(UUID id, UUID actorUserId) {
        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot resume another user's session");
        }
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already stopped");
        }
        if (session.getPausedAt() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session is not paused");
        }

        Instant resumedAt = Instant.now();
        accruePausedDurationSeconds(session, resumedAt);
        session.setPausedAt(null);
        session.setLastSentHeartBeat(resumedAt);
        return toSessionDtoWithSocial(sessionRepo.save(session), actorUserId);
    }

    @Transactional
    public SessionDto stop(UUID id, UUID actorUserId, SessionStopDto body) {
        Session s = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if(!s.getUser().getId().equals(actorUserId)){
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot stop another user's session");
        }

        if(s.getEndedAt() != null){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already stopped");
        }
        BigDecimal finalMetricValue = body.metricValue();
        if (finalMetricValue == null && s.getMetricCurrentValue() != null) {
            finalMetricValue = s.getMetricCurrentValue();
        }
        validateStopMetric(s.getActivityType(), finalMetricValue);
        Instant endedAt = Instant.now();
        if (s.getPausedAt() != null) {
            accruePausedDurationSeconds(s, endedAt);
            s.setPausedAt(null);
        }
        s.setEndedAt(endedAt);
        s.setMetricValue(finalMetricValue);
        SessionDto stopped = toSessionDtoWithSocial(sessionRepo.save(s), actorUserId);
        endLinkedSessions(id, endedAt);
        roomEventService.publish(id, "ended", Map.of("sessionId", id));
        roomEventService.close(id);
        return stopped;
    }

    /** Ends every participant session that tracks time in the given host session's room. */
    @Transactional
    public void endLinkedSessions(UUID hostSessionId, Instant endedAt) {
        for (Session linked : sessionRepo.findAllByHostSession_IdAndEndedAtIsNull(hostSessionId)) {
            endLinkedSession(linked, endedAt);
        }
    }

    @Transactional
    public void endLinkedSession(Session linked, Instant endedAt) {
        if (linked.getEndedAt() != null) {
            return;
        }
        if (linked.getPausedAt() != null) {
            accruePausedDurationSeconds(linked, endedAt);
            linked.setPausedAt(null);
        }
        linked.setEndedAt(endedAt);
        sessionRepo.save(linked);
    }

    /** Starts a private session for a room participant, mirroring the host's activity. */
    @Transactional
    public Session startLinkedSession(User participant, Session host) {
        Session linked = new Session();
        linked.setUser(participant);
        linked.setActivityType(host.getActivityType());
        linked.setTitle(host.getTitle());
        linked.setVisibility(Visibility.PRIVATE);
        linked.setHostSession(host);
        Instant now = Instant.now();
        linked.setStartedAt(now);
        linked.setLastSentHeartBeat(now);
        linked.setPausedDurationSeconds(0L);
        linked.setGoalType(GoalType.NONE);
        return sessionRepo.save(linked);
    }

    public Page<SessionDto> findVisibleSessions(UUID actorUserId, UUID targetUserId, @Nullable Visibility visibility, Pageable pageable){
        boolean isOwner = targetUserId.equals(actorUserId);
        Page<Session> sessions;
        if(isOwner) {
            if (visibility == null) {
                sessions = sessionRepo.findByUserIdOrderByStartedAtDesc(targetUserId, pageable);
            } else {
                sessions = sessionRepo.findByUserIdAndVisibilityOrderByStartedAtDesc(targetUserId, visibility, pageable);
            }
        }else{
            boolean areFriends = areUsersFriends(actorUserId, targetUserId);
            if (areFriends) {
                sessions = sessionRepo.findByUserIdAndVisibilityInOrderByStartedAtDesc(
                        targetUserId,
                        List.of(Visibility.PUBLIC, Visibility.FRIENDS),
                        pageable
                );
            } else {
                sessions = sessionRepo.findByUserIdAndVisibilityOrderByStartedAtDesc(targetUserId, Visibility.PUBLIC, pageable);
            }
        }
        SessionSocialSummaries summaries = loadSocialSummaries(sessions.getContent(), actorUserId);
        return sessions.map(session -> {
            SessionDto dto = toSessionDto(session, summaries);
            return isOwner ? dto : dto.withoutPrivateNote();
        });
    }

    public Page<FeedSessionDto> getFeedSessions(UUID actorUserId, Pageable pageable){
        Set<UUID> friendIds = new LinkedHashSet<>(friendRepository.findFriendIds(actorUserId));

        if (friendIds.isEmpty()) {
            return Page.empty(pageable);
        }

        Page<Session> sessions = sessionRepo.findByUser_IdInAndVisibilityInOrderByStartedAtDesc(
                List.copyOf(friendIds),
                List.of(Visibility.PUBLIC, Visibility.FRIENDS),
                pageable
        );

        SessionSocialSummaries summaries = loadSocialSummaries(sessions.getContent(), actorUserId);
        return sessions.map(session -> toFeedSessionDto(session, summaries));
    }

    private SessionSocialSummaries loadSocialSummaries(List<Session> sessions, UUID actorUserId) {
        if (sessions.isEmpty()) {
            return SessionSocialSummaries.empty();
        }

        List<UUID> sessionIds = sessions.stream()
                .map(Session::getId)
                .toList();

        Map<UUID, Long> likesCounts = toCountMap(
                sessionReactionRepository.countBySessionIdsAndType(sessionIds, ReactionType.LIKE)
        );
        Set<UUID> likedSessionIds = sessionReactionRepository.findSessionIdsReactedByUser(
                sessionIds,
                actorUserId,
                ReactionType.LIKE
        );
        Map<UUID, Long> commentCounts = toCountMap(sessionCommentRepository.countBySessionIds(sessionIds));

        Map<UUID, Map<String, Long>> reactionCounts = new HashMap<>();
        sessionReactionRepository.countBySessionIdsAndTypes(sessionIds, ReactionType.EXTRAS).forEach(row ->
                reactionCounts.computeIfAbsent(row.getSessionId(), id -> new HashMap<>())
                        .put(row.getType().name(), row.getCount()));
        Map<UUID, List<String>> myReactions = new HashMap<>();
        sessionReactionRepository.findReactionsByUser(sessionIds, actorUserId, ReactionType.EXTRAS).forEach(row ->
                myReactions.computeIfAbsent(row.getSessionId(), id -> new ArrayList<>()).add(row.getType().name()));

        // A participant's own session points at the host session whose room they are in.
        Map<UUID, Long> guestCounts = toCountMap(sessionJoinRequestRepository.countBySessionIdsAndStatus(
                sessions.stream().map(SessionService::roomIdOf).distinct().toList(),
                SessionJoinRequestStatus.ACCEPTED
        ));

        return new SessionSocialSummaries(likesCounts, likedSessionIds, commentCounts, reactionCounts, myReactions, guestCounts);
    }

    private static UUID roomIdOf(Session session) {
        return session.getHostSession() != null ? session.getHostSession().getId() : session.getId();
    }

    private Map<UUID, Long> toCountMap(List<SessionAggregateCount> counts) {
        return counts.stream()
                .collect(Collectors.toMap(SessionAggregateCount::getSessionId, SessionAggregateCount::getCount));
    }

    private SessionDto toSessionDto(Session session, SessionSocialSummaries summaries) {
        return mapper.toDto(session).withSocialSummary(
                summaries.likesCount(session.getId()),
                summaries.likedByMe(session.getId()),
                summaries.commentCount(session.getId()),
                summaries.reactionCounts(session.getId()),
                summaries.myReactions(session.getId()),
                summaries.participantCount(session)
        );
    }

    private SessionDto toSessionDtoWithSocial(Session session, UUID actorUserId) {
        return toSessionDto(session, loadSocialSummaries(List.of(session), actorUserId));
    }

    private FeedSessionDto toFeedSessionDto(Session session, SessionSocialSummaries summaries) {
        UUID sessionId = session.getId();
        return new FeedSessionDto(
                sessionId,
                session.getUser().getId(),
                session.getUser().getUsername(),
                session.getUser().getProfileImage(),
                session.getActivityType().getId(),
                session.getActivityType().getName(),
                session.getTitle(),
                session.getMetricValue(),
                session.getActivityType().getMetricLabel(),
                session.getStartedAt(),
                session.getEndedAt(),
                session.getPausedAt(),
                session.getPausedDurationSeconds(),
                session.isPaused(),
                session.isLive() && !session.isPaused(),
                session.getVisibility(),
                summaries.likesCount(sessionId),
                summaries.likedByMe(sessionId),
                summaries.commentCount(sessionId),
                summaries.reactionCounts(sessionId),
                summaries.myReactions(sessionId),
                summaries.participantCount(session)
        );
    }

    private record SessionSocialSummaries(Map<UUID, Long> likesCounts,
                                          Set<UUID> likedSessionIds,
                                          Map<UUID, Long> commentCounts,
                                          Map<UUID, Map<String, Long>> reactionCounts,
                                          Map<UUID, List<String>> myReactions,
                                          Map<UUID, Long> guestCounts) {
        static SessionSocialSummaries empty() {
            return new SessionSocialSummaries(Map.of(), Set.of(), Map.of(), Map.of(), Map.of(), Map.of());
        }

        long participantCount(Session session) {
            return 1 + guestCounts.getOrDefault(roomIdOf(session), 0L);
        }

        Map<String, Long> reactionCounts(UUID sessionId) {
            return reactionCounts.getOrDefault(sessionId, Map.of());
        }

        List<String> myReactions(UUID sessionId) {
            return myReactions.getOrDefault(sessionId, List.of());
        }

        long likesCount(UUID sessionId) {
            return likesCounts.getOrDefault(sessionId, 0L);
        }

        boolean likedByMe(UUID sessionId) {
            return likedSessionIds.contains(sessionId);
        }

        long commentCount(UUID sessionId) {
            return commentCounts.getOrDefault(sessionId, 0L);
        }
    }

    private boolean areUsersFriends(UUID actorUserId, UUID targetUserId) {
        return friendRepository.existsByUser_IdAndFriend_Id(actorUserId, targetUserId)
                || friendRepository.existsByUser_IdAndFriend_Id(targetUserId, actorUserId);
    }

    @Transactional
    public Optional<SessionDto> getLiveSessionOfUser(UUID actorUserId) {
        return sessionRepo.findFirstByUser_IdAndEndedAtIsNullOrderByStartedAtDesc(actorUserId)
                .map(session -> {
                    autoPauseIfStale(session, Instant.now());
                    return toSessionDtoWithSocial(session, actorUserId);
                });
    }

    @Transactional(dontRollbackOn = ResponseStatusException.class)
    public void heartbeat(UUID id, UUID actorUserId) {
        Session session = sessionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getId().equals(actorUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot heartbeat another user's session");
        }
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already stopped");
        }

        Instant now = Instant.now();
        autoPauseIfStale(session, now);

        if (session.getPausedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Session already paused");
        }

        session.setLastSentHeartBeat(now);
        sessionRepo.save(session);
    }

    @Scheduled(fixedDelayString = "${app.sessions.freshness.sweep-interval:60s}")
    @Transactional
    public void autoPauseStaleLiveSessions() {
        Instant now = Instant.now();
        for (Session session : sessionRepo.findAllByEndedAtIsNullAndPausedAtIsNull()) {
            autoPauseIfStale(session, now);
        }
    }

    public Page<SessionDto> getMySessions(UUID userId,
                                          @Nullable LocalDate from,
                                          @Nullable LocalDate to,
                                          @Nullable String zoneName,
                                          @Nullable UUID activityTypeId,
                                          @Nullable Visibility visibility,
                                          @Nullable String status,
                                          Pageable pageable) {
        SessionQuerySupport.validateDateRange(from, to);
        SessionQuerySupport.SessionStatusFilter statusFilter = SessionQuerySupport.parseStatus(status);
        Specification<Session> spec = SessionQuerySupport.buildMySessionsSpec(userId, from, to, ActivityDays.zone(zoneName), activityTypeId, visibility, statusFilter);
        Page<Session> sessions = sessionRepo.findAll(spec, pageable);
        SessionSocialSummaries summaries = loadSocialSummaries(sessions.getContent(), userId);
        return sessions.map(session -> toSessionDto(session, summaries));
    }

    private void validateStopMetric(ActivityType activityType, BigDecimal metricValue) {
        MetricKind metricKind = activityType.getMetricKind() == null ? MetricKind.NONE : activityType.getMetricKind();

        if (metricKind == MetricKind.NONE && metricValue != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This activity type does not accept a metric value");
        }
        if (metricValue != null && metricValue.compareTo(BigDecimal.ZERO) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricValue must be greater than or equal to 0");
        }

        if (metricKind == MetricKind.INTEGER && metricValue != null && metricValue.stripTrailingZeros().scale() > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricValue must be a whole number for INTEGER metrics");
        }
    }

    private void notifyFriendsAboutSessionStart(Session session, User actor, Boolean notifyFriends) {
        if (!Boolean.TRUE.equals(notifyFriends)) {
            return;
        }

        Visibility visibility = session.getVisibility();
        if (visibility != Visibility.PUBLIC && visibility != Visibility.FRIENDS) {
            return;
        }

        UUID actorId = actor.getId();
        Set<UUID> recipientIds = new LinkedHashSet<>();

        friendRepository.findAllByUser_Id(actorId).forEach(friendship -> {
            User recipient = friendship.getFriend();
            if (recipient != null && recipient.getId() != null && !actorId.equals(recipient.getId()) && recipientIds.add(recipient.getId())) {
                notificationService.notifySessionStarted(recipient, actor, session.getId());
            }
        });

        friendRepository.findAllByFriend_Id(actorId).forEach(friendship -> {
            User recipient = friendship.getUser();
            if (recipient != null && recipient.getId() != null && !actorId.equals(recipient.getId()) && recipientIds.add(recipient.getId())) {
                notificationService.notifySessionStarted(recipient, actor, session.getId());
            }
        });
    }

    private void validateLiveMetricProgress(ActivityType activityType, BigDecimal metricCurrentValue) {
        MetricKind metricKind = activityType.getMetricKind() == null ? MetricKind.NONE : activityType.getMetricKind();
        if (metricKind == MetricKind.NONE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This activity type does not support live metric progress");
        }
        if (metricCurrentValue.compareTo(BigDecimal.ZERO) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricCurrentValue must be greater than or equal to 0");
        }
        if (metricKind == MetricKind.INTEGER && metricCurrentValue.stripTrailingZeros().scale() > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "metricCurrentValue must be a whole number for INTEGER metrics");
        }
    }

    private void validateAndApplyGoal(Session session,
                                      @Nullable GoalType rawGoalType,
                                      @Nullable BigDecimal rawGoalTarget,
                                      @Nullable String rawGoalNote) {
        GoalType goalType = rawGoalType == null ? GoalType.NONE : rawGoalType;
        BigDecimal goalTarget = rawGoalTarget;

        if (goalType == GoalType.NONE) {
            goalTarget = null;
        } else {
            if (goalTarget == null || goalTarget.compareTo(BigDecimal.ZERO) <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "goalTarget must be greater than 0");
            }
            if (goalType == GoalType.METRIC) {
                MetricKind metricKind = session.getActivityType().getMetricKind() == null
                        ? MetricKind.NONE
                        : session.getActivityType().getMetricKind();
                if (metricKind == MetricKind.NONE) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "METRIC goal is not allowed for activity types without metrics");
                }
                if (metricKind == MetricKind.INTEGER && goalTarget.stripTrailingZeros().scale() > 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "goalTarget must be a whole number for INTEGER metrics");
                }
            }
        }

        String goalNote = rawGoalNote == null ? null : rawGoalNote.trim();
        if (goalNote != null && goalNote.isBlank()) {
            goalNote = null;
        }

        session.setGoalType(goalType);
        session.setGoalTarget(goalTarget);
        session.setGoalNote(goalNote);
    }

    private void accruePausedDurationSeconds(Session session, Instant now) {
        if (session.getPausedAt() == null) {
            return;
        }
        long current = session.getPausedDurationSeconds() == null ? 0L : session.getPausedDurationSeconds();
        long delta = Math.max(0, Duration.between(session.getPausedAt(), now).getSeconds());
        session.setPausedDurationSeconds(current + delta);
    }

    private void autoPauseIfStale(Session session, Instant now) {
        if (session.getEndedAt() != null || session.getPausedAt() != null) {
            return;
        }

        Instant staleCutoff = computeStaleCutoff(session);
        if (staleCutoff.isAfter(now)) {
            return;
        }

        session.setPausedAt(staleCutoff);
        sessionRepo.save(session);
    }

    private Instant computeStaleCutoff(Session session) {
        Instant freshnessBase = session.getLastSentHeartBeat() != null
                ? session.getLastSentHeartBeat()
                : session.getStartedAt();
        return freshnessBase.plus(sessionFreshnessProperties.getStaleAfter());
    }

}
