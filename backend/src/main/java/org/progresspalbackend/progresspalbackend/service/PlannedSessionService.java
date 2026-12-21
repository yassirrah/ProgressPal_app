package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.PlannedSession;
import org.progresspalbackend.progresspalbackend.domain.PlannedSessionInvitee;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.planned.PlannedSessionCreateDto;
import org.progresspalbackend.progresspalbackend.dto.planned.PlannedSessionDto;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.repository.PlannedSessionInviteeRepository;
import org.progresspalbackend.progresspalbackend.repository.PlannedSessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Sessions planned for later: friends can RSVP and everyone is reminded shortly before the start. */
@Service
@RequiredArgsConstructor
public class PlannedSessionService {

    private static final Duration REMINDER_LEAD = Duration.ofMinutes(10);
    private static final Duration KEEP_AFTER_START = Duration.ofHours(1);
    private static final int MAX_INVITES = 20;

    private final PlannedSessionRepository plannedRepo;
    private final PlannedSessionInviteeRepository inviteeRepo;
    private final UserRepository userRepo;
    private final FriendRepository friendRepo;
    private final NotificationService notificationService;
    private final PushDeliveryService pushDeliveryService;

    @Transactional
    public PlannedSessionDto create(UUID hostId, PlannedSessionCreateDto dto) {
        String title = dto == null || dto.title() == null ? "" : dto.title().trim();
        if (title.isEmpty() || title.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "title must be 1-80 characters");
        }
        if (dto.scheduledAt() == null || dto.scheduledAt().isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scheduledAt must be in the future");
        }
        Set<UUID> invitees = new LinkedHashSet<>(dto.friendIds() == null ? List.of() : dto.friendIds());
        invitees.remove(hostId);
        if (invitees.size() > MAX_INVITES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can invite at most " + MAX_INVITES + " friends");
        }
        if (!new HashSet<>(friendRepo.findFriendIds(hostId)).containsAll(invitees)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only invite your friends");
        }
        User host = userRepo.findById(hostId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        PlannedSession planned = new PlannedSession();
        planned.setHostId(hostId);
        planned.setTitle(title);
        planned.setScheduledAt(dto.scheduledAt());
        planned = plannedRepo.save(planned);

        for (User invitee : userRepo.findAllById(invitees)) {
            PlannedSessionInvitee row = new PlannedSessionInvitee();
            row.setPlannedSessionId(planned.getId());
            row.setUserId(invitee.getId());
            row.setStatus(PlannedSessionInvitee.Status.INVITED);
            inviteeRepo.save(row);
            notificationService.notifyPlannedSessionInvite(invitee, host, planned.getId(), title);
        }
        return toDto(planned, hostId);
    }

    @Transactional(readOnly = true)
    public List<PlannedSessionDto> listUpcoming(UUID userId) {
        Instant cutoff = Instant.now().minus(KEEP_AFTER_START);
        List<PlannedSession> all = new ArrayList<>(plannedRepo.findByHostIdAndScheduledAtAfter(userId, cutoff));
        List<UUID> invitedIds = inviteeRepo.findByUserId(userId).stream()
                .filter(i -> i.getStatus() != PlannedSessionInvitee.Status.DECLINED)
                .map(PlannedSessionInvitee::getPlannedSessionId)
                .toList();
        plannedRepo.findAllById(invitedIds).stream()
                .filter(p -> p.getScheduledAt().isAfter(cutoff))
                .forEach(all::add);
        return all.stream()
                .sorted(Comparator.comparing(PlannedSession::getScheduledAt))
                .map(p -> toDto(p, userId))
                .toList();
    }

    @Transactional
    public PlannedSessionDto respond(UUID userId, UUID plannedId, boolean going) {
        PlannedSession planned = plannedRepo.findById(plannedId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Plan not found"));
        PlannedSessionInvitee me = inviteeRepo.findByPlannedSessionIdAndUserId(plannedId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Plan not found"));
        me.setStatus(going ? PlannedSessionInvitee.Status.GOING : PlannedSessionInvitee.Status.DECLINED);
        inviteeRepo.save(me);
        return toDto(planned, userId);
    }

    @Transactional
    public void cancel(UUID hostId, UUID plannedId) {
        PlannedSession planned = plannedRepo.findById(plannedId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Plan not found"));
        if (!planned.getHostId().equals(hostId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the host can cancel a plan");
        }
        plannedRepo.delete(planned);
    }

    /** Sends a reminder shortly before each planned session starts. */
    @Scheduled(fixedDelayString = "${app.planned-sessions.reminder-interval:60000}")
    @Transactional
    public void sendDueReminders() {
        Instant now = Instant.now();
        for (PlannedSession planned : plannedRepo.findByRemindedAtIsNullAndScheduledAtBetween(
                now.minus(Duration.ofMinutes(5)), now.plus(REMINDER_LEAD))) {
            planned.setRemindedAt(now);
            plannedRepo.save(planned);
            userRepo.findById(planned.getHostId()).ifPresent(host -> {
                pushDeliveryService.sendToUser(host.getId(), "ProgressPal",
                        "\"" + planned.getTitle() + "\" starts soon.", "/plans");
                for (PlannedSessionInvitee invitee : inviteeRepo.findByPlannedSessionId(planned.getId())) {
                    if (invitee.getStatus() != PlannedSessionInvitee.Status.GOING) continue;
                    userRepo.findById(invitee.getUserId()).ifPresent(user ->
                            notificationService.notifyPlannedSessionReminder(user, host, planned.getId(), planned.getTitle()));
                }
            });
        }
    }

    private PlannedSessionDto toDto(PlannedSession planned, UUID viewerId) {
        List<PlannedSessionInvitee> invitees = inviteeRepo.findByPlannedSessionId(planned.getId());
        Set<UUID> userIds = new HashSet<>();
        userIds.add(planned.getHostId());
        invitees.forEach(i -> userIds.add(i.getUserId()));
        Map<UUID, User> users = userRepo.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        List<PlannedSessionDto.Attendee> attendees = invitees.stream()
                .filter(i -> i.getStatus() != PlannedSessionInvitee.Status.DECLINED && users.containsKey(i.getUserId()))
                .map(i -> new PlannedSessionDto.Attendee(i.getUserId(), users.get(i.getUserId()).getUsername(), i.getStatus().name()))
                .sorted(Comparator.comparing(PlannedSessionDto.Attendee::username))
                .toList();
        String myStatus = planned.getHostId().equals(viewerId) ? "HOST"
                : invitees.stream().filter(i -> i.getUserId().equals(viewerId)).findFirst()
                .map(i -> i.getStatus().name()).orElse(null);
        User host = users.get(planned.getHostId());
        return new PlannedSessionDto(planned.getId(), planned.getTitle(), planned.getScheduledAt(),
                planned.getHostId(), host == null ? null : host.getUsername(), myStatus, attendees);
    }
}
