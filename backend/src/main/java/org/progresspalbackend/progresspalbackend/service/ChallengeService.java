package org.progresspalbackend.progresspalbackend.service;

import org.progresspalbackend.progresspalbackend.domain.Visibility;
import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.Challenge;
import org.progresspalbackend.progresspalbackend.domain.ChallengeParticipant;
import org.progresspalbackend.progresspalbackend.domain.ChallengeParticipantStatus;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.challenge.ChallengeCreateDto;
import org.progresspalbackend.progresspalbackend.dto.challenge.ChallengeDto;
import org.progresspalbackend.progresspalbackend.dto.challenge.ChallengeStandingDto;
import org.progresspalbackend.progresspalbackend.repository.ChallengeParticipantRepository;
import org.progresspalbackend.progresspalbackend.repository.ChallengeRepository;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Time-boxed friends challenges ranked by total focus time. */
@Service
@RequiredArgsConstructor
public class ChallengeService {

    public static final Set<Integer> ALLOWED_DURATIONS = Set.of(3, 7, 14, 30);
    private static final int MAX_INVITES = 20;

    private final ChallengeRepository challengeRepo;
    private final ChallengeParticipantRepository participantRepo;
    private final UserRepository userRepo;
    private final FriendRepository friendRepo;
    private final SessionRepository sessionRepo;
    private final NotificationService notificationService;

    @Transactional
    public ChallengeDto create(UUID userId, ChallengeCreateDto dto, String zoneName) {
        String title = dto == null || dto.title() == null ? "" : dto.title().trim();
        if (title.isEmpty() || title.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "title must be 1-80 characters");
        }
        int days = dto.durationDays() == null ? 7 : dto.durationDays();
        if (!ALLOWED_DURATIONS.contains(days)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "durationDays must be one of 3, 7, 14, 30");
        }
        Set<UUID> invitees = new HashSet<>(dto.friendIds() == null ? List.of() : dto.friendIds());
        invitees.remove(userId);
        if (invitees.size() > MAX_INVITES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can invite at most " + MAX_INVITES + " friends");
        }
        Set<UUID> friendIds = new HashSet<>(friendRepo.findFriendIds(userId));
        if (!friendIds.containsAll(invitees)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only invite your friends");
        }
        User creator = userRepo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        ZoneId zone = ActivityDays.zone(zoneName);
        LocalDate today = LocalDate.now(zone);
        Challenge challenge = new Challenge();
        challenge.setTimeZone(zone.getId());
        challenge.setCreatorId(userId);
        challenge.setTitle(title);
        challenge.setStartsOn(today);
        challenge.setEndsOn(today.plusDays(days - 1L));
        challenge = challengeRepo.save(challenge);

        addParticipant(challenge.getId(), userId, ChallengeParticipantStatus.JOINED);
        for (User invitee : userRepo.findAllById(invitees)) {
            addParticipant(challenge.getId(), invitee.getId(), ChallengeParticipantStatus.INVITED);
            notificationService.notifyChallengeInvite(invitee, creator, challenge.getId(), title);
        }
        return toDto(challenge, userId);
    }

    @Transactional(readOnly = true)
    public List<ChallengeDto> listMine(UUID userId) {
        List<UUID> ids = participantRepo.findByUserId(userId).stream()
                .filter(p -> p.getStatus() != ChallengeParticipantStatus.DECLINED)
                .map(ChallengeParticipant::getChallengeId)
                .toList();
        return challengeRepo.findAllById(ids).stream()
                .sorted(Comparator.comparing(Challenge::getEndsOn).reversed().thenComparing(Challenge::getTitle))
                .map(c -> toDto(c, userId))
                .toList();
    }

    @Transactional(readOnly = true)
    public ChallengeDto get(UUID userId, UUID challengeId) {
        Challenge challenge = requireVisible(userId, challengeId);
        return toDto(challenge, userId);
    }

    @Transactional
    public ChallengeDto respond(UUID userId, UUID challengeId, boolean accept) {
        Challenge challenge = challengeRepo.findById(challengeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Challenge not found"));
        ChallengeParticipant me = participantRepo.findByChallengeIdAndUserId(challengeId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Challenge not found"));
        if (me.getStatus() == ChallengeParticipantStatus.INVITED) {
            me.setStatus(accept ? ChallengeParticipantStatus.JOINED : ChallengeParticipantStatus.DECLINED);
            participantRepo.save(me);
        } else if (!accept && me.getStatus() == ChallengeParticipantStatus.JOINED
                && !challenge.getCreatorId().equals(userId)) {
            me.setStatus(ChallengeParticipantStatus.DECLINED);
            participantRepo.save(me);
        }
        return toDto(challenge, userId);
    }

    private Challenge requireVisible(UUID userId, UUID challengeId) {
        Challenge challenge = challengeRepo.findById(challengeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Challenge not found"));
        boolean visible = participantRepo.findByChallengeIdAndUserId(challengeId, userId)
                .map(p -> p.getStatus() != ChallengeParticipantStatus.DECLINED)
                .orElse(false);
        if (!visible) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Challenge not found");
        }
        return challenge;
    }

    private void addParticipant(UUID challengeId, UUID userId, ChallengeParticipantStatus status) {
        ChallengeParticipant p = new ChallengeParticipant();
        p.setChallengeId(challengeId);
        p.setUserId(userId);
        p.setStatus(status);
        participantRepo.save(p);
    }

    private ChallengeDto toDto(Challenge challenge, UUID viewerId) {
        List<ChallengeParticipant> participants = participantRepo.findByChallengeId(challenge.getId()).stream()
                .filter(p -> p.getStatus() != ChallengeParticipantStatus.DECLINED)
                .toList();
        Map<UUID, User> users = userRepo.findAllById(
                participants.stream().map(ChallengeParticipant::getUserId).toList())
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));

        ZoneId zone = ActivityDays.zone(challenge.getTimeZone());
        Instant from = challenge.getStartsOn().atStartOfDay(zone).toInstant();
        Instant to = challenge.getEndsOn().plusDays(1).atStartOfDay(zone).toInstant();
        Instant now = Instant.now();

        List<UUID> joinedIds = participants.stream()
                .filter(p -> p.getStatus() == ChallengeParticipantStatus.JOINED)
                .map(ChallengeParticipant::getUserId)
                .toList();
        Map<UUID, Long> focusSeconds = sessionRepo.findForChallenge(joinedIds, from, to, Visibility.PRIVATE).stream()
                .collect(Collectors.groupingBy(s -> s.getUser().getId(),
                        Collectors.summingLong(s -> durationSeconds(s, now))));

        List<ChallengeStandingDto> standings = new ArrayList<>();
        for (ChallengeParticipant p : participants) {
            User u = users.get(p.getUserId());
            if (u == null) continue;
            long seconds = focusSeconds.getOrDefault(p.getUserId(), 0L);
            standings.add(new ChallengeStandingDto(
                    u.getId(), u.getUsername(), u.getProfileImage(), p.getStatus().name(), seconds, null));
        }
        standings.sort(Comparator.comparingLong(ChallengeStandingDto::focusSeconds).reversed()
                .thenComparing(ChallengeStandingDto::username));

        List<ChallengeStandingDto> ranked = new ArrayList<>();
        int rank = 0;
        for (ChallengeStandingDto s : standings) {
            boolean joined = "JOINED".equals(s.status());
            if (joined) rank++;
            ranked.add(new ChallengeStandingDto(s.userId(), s.username(), s.profileImage(), s.status(),
                    s.focusSeconds(), joined ? rank : null));
        }

        LocalDate today = LocalDate.now(zone);
        String state = today.isBefore(challenge.getStartsOn()) ? "UPCOMING"
                : today.isAfter(challenge.getEndsOn()) ? "ENDED" : "ACTIVE";
        String myStatus = participants.stream().filter(p -> p.getUserId().equals(viewerId))
                .findFirst().map(p -> p.getStatus().name()).orElse(null);
        return new ChallengeDto(challenge.getId(), challenge.getTitle(), challenge.getCreatorId(),
                challenge.getStartsOn(), challenge.getEndsOn(), state, myStatus, ranked);
    }

    private static long durationSeconds(Session session, Instant now) {
        Instant end = session.getEndedAt() == null ? now : session.getEndedAt();
        long raw = Math.max(0, Duration.between(session.getStartedAt(), end).getSeconds());
        long paused = session.getPausedDurationSeconds() == null ? 0L : session.getPausedDurationSeconds();
        if (session.getPausedAt() != null) {
            paused += Math.max(0, Duration.between(session.getPausedAt(), end).getSeconds());
        }
        return Math.max(0, raw - paused);
    }
}
