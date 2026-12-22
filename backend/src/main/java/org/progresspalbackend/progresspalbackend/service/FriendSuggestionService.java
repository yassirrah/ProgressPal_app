package org.progresspalbackend.progresspalbackend.service;

import org.progresspalbackend.progresspalbackend.repository.UserIdName;
import org.springframework.data.domain.PageRequest;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.progresspalbackend.progresspalbackend.domain.FriendshipStatus;
import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.Friendship.FriendSuggestionDto;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.repository.FriendshipPair;
import org.progresspalbackend.progresspalbackend.repository.FriendRequestRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionCommentRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionReactionRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserActivityTypeActivity;
import org.progresspalbackend.progresspalbackend.repository.UserAggregateCount;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class FriendSuggestionService {

    private static final int MUTUAL_FRIEND_WEIGHT = 6;
    private static final int SHARED_ACTIVITY_WEIGHT = 3;
    private static final int INTERACTION_WEIGHT = 2;
    private static final int RECENT_ACTIVITY_WEIGHT = 1;
    private static final int MAX_SUGGESTION_LIMIT = 30;

    private final FriendRepository friendRepository;
    private final FriendRequestRepository friendRequestRepository;
    private final UserRepository userRepo;
    private final SessionRepository sessionRepository;
    private final SessionCommentRepository sessionCommentRepository;
    private final SessionReactionRepository sessionReactionRepository;

    @Transactional(readOnly = true)
    public List<FriendSuggestionDto> getSuggestions(UUID actorUserId, int limit) {
        userRepo.findById(actorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        int cappedLimit = Math.max(1, Math.min(limit, MAX_SUGGESTION_LIMIT));

        Set<UUID> actorFriendIds = new HashSet<>(friendRepository.findFriendIds(actorUserId));
        Map<UUID, Set<UUID>> friendGraph = actorFriendIds.isEmpty()
                ? Map.of()
                : buildFriendGraph(friendRepository.findPairsTouching(actorFriendIds));

        Set<UUID> excludedIds = new HashSet<>(actorFriendIds);
        excludedIds.add(actorUserId);

        friendRequestRepository.findAllByRequester_IdAndStatus(actorUserId, FriendshipStatus.PENDING)
                .forEach(request -> excludedIds.add(request.getReceiver().getId()));
        friendRequestRepository.findAllByReceiver_IdAndStatus(actorUserId, FriendshipStatus.PENDING)
                .forEach(request -> excludedIds.add(request.getRequester().getId()));

        Instant now = Instant.now();
        Instant cutoff30d = now.minus(30, ChronoUnit.DAYS);
        Instant cutoff7d = now.minus(7, ChronoUnit.DAYS);

        Map<UUID, Set<UUID>> userActivityTypes = new HashMap<>();
        Set<UUID> recentlyActiveUserIds = new HashSet<>();
        for (UserActivityTypeActivity row : sessionRepository.findActivityTypesStartedAfter(cutoff30d)) {
            userActivityTypes.computeIfAbsent(row.getUserId(), ignored -> new HashSet<>()).add(row.getActivityTypeId());
            Instant lastStartedAt = row.getLastStartedAt();
            if (lastStartedAt != null && !lastStartedAt.isBefore(cutoff7d)) {
                recentlyActiveUserIds.add(row.getUserId());
            }
        }

        Map<UUID, Long> interactionsByUser = loadInteractionCounts(actorUserId, cutoff30d);

        Set<UUID> actorActivityTypes = userActivityTypes.getOrDefault(actorUserId, Set.of());

        // Only people with something in common, or recent activity, can score.
        Set<UUID> signalIds = new HashSet<>(friendGraph.keySet());
        signalIds.addAll(userActivityTypes.keySet());
        signalIds.addAll(interactionsByUser.keySet());
        signalIds.removeAll(excludedIds);

        List<UserIdName> candidates = new ArrayList<>(
                signalIds.isEmpty() ? List.of() : userRepo.findNamesByIds(signalIds));
        // Everyone else scores zero and ranks by name, so the first few are all that can make the list.
        Set<UUID> notFillers = new HashSet<>(excludedIds);
        notFillers.addAll(signalIds);
        candidates.addAll(userRepo.findNamesExcluding(notFillers, PageRequest.of(0, cappedLimit)));

        List<ScoredSuggestion> scoredSuggestions = new ArrayList<>();
        for (UserIdName candidate : candidates) {
            UUID candidateId = candidate.id();
            Set<UUID> candidateFriends = friendGraph.getOrDefault(candidateId, Set.of());
            int mutualFriends = countOverlap(actorFriendIds, candidateFriends);
            int sharedActivityTypes = countOverlap(
                    actorActivityTypes,
                    userActivityTypes.getOrDefault(candidateId, Set.of())
            );
            int interactionCount = (int) Math.min(Integer.MAX_VALUE, interactionsByUser.getOrDefault(candidateId, 0L));
            boolean recentlyActive = recentlyActiveUserIds.contains(candidateId);

            int score = (mutualFriends * MUTUAL_FRIEND_WEIGHT)
                    + (sharedActivityTypes * SHARED_ACTIVITY_WEIGHT)
                    + (interactionCount * INTERACTION_WEIGHT)
                    + (recentlyActive ? RECENT_ACTIVITY_WEIGHT : 0);

            List<String> reasons = buildReasons(mutualFriends, sharedActivityTypes, interactionCount, recentlyActive);

            scoredSuggestions.add(new ScoredSuggestion(
                    candidate,
                    score,
                    mutualFriends,
                    sharedActivityTypes,
                    interactionCount,
                    recentlyActive,
                    reasons
            ));
        }

        List<ScoredSuggestion> best = scoredSuggestions.stream()
                .sorted(Comparator
                        .comparingInt(ScoredSuggestion::score).reversed()
                        .thenComparing(suggestion -> suggestion.user().username(), String.CASE_INSENSITIVE_ORDER))
                .limit(cappedLimit)
                .toList();
        Map<UUID, User> users = userRepo.findAllById(best.stream().map(suggestion -> suggestion.user().id()).toList())
                .stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        return best.stream()
                .map(suggestion -> new FriendSuggestionDto(
                        suggestion.user().id(),
                        suggestion.user().username(),
                        users.get(suggestion.user().id()).getProfileImage(),
                        suggestion.score(),
                        suggestion.mutualFriends(),
                        suggestion.sharedActivityTypes(),
                        suggestion.interactionCount(),
                        suggestion.recentlyActive(),
                        suggestion.reasons()
                ))
                .toList();
    }

    private Map<UUID, Set<UUID>> buildFriendGraph(List<FriendshipPair> friendships) {
        Map<UUID, Set<UUID>> graph = new HashMap<>();
        for (FriendshipPair friendship : friendships) {
            UUID userId = friendship.getUserId();
            UUID friendId = friendship.getFriendId();
            graph.computeIfAbsent(userId, ignored -> new HashSet<>()).add(friendId);
            graph.computeIfAbsent(friendId, ignored -> new HashSet<>()).add(userId);
        }
        return graph;
    }

    /**
     * Comments and likes exchanged between the actor and each other user since the cutoff,
     * in both directions, keyed by the other user's id. Four grouped queries in total,
     * instead of four count queries per candidate.
     */
    private Map<UUID, Long> loadInteractionCounts(UUID actorUserId, Instant cutoff) {
        Map<UUID, Long> totals = new HashMap<>();
        List<List<UserAggregateCount>> sources = List.of(
                sessionCommentRepository.countByAuthorGroupedBySessionOwner(actorUserId, cutoff),
                sessionCommentRepository.countOnOwnerSessionsGroupedByAuthor(actorUserId, cutoff),
                sessionReactionRepository.countByUserGroupedBySessionOwner(actorUserId, ReactionType.LIKE, cutoff),
                sessionReactionRepository.countOnOwnerSessionsGroupedByUser(actorUserId, ReactionType.LIKE, cutoff)
        );
        for (List<UserAggregateCount> rows : sources) {
            for (UserAggregateCount row : rows) {
                totals.merge(row.getUserId(), row.getCount(), Long::sum);
            }
        }
        return totals;
    }

    private int countOverlap(Set<UUID> left, Set<UUID> right) {
        if (left.isEmpty() || right.isEmpty()) {
            return 0;
        }
        Set<UUID> smaller = left.size() <= right.size() ? left : right;
        Set<UUID> bigger = smaller == left ? right : left;
        int overlap = 0;
        for (UUID value : smaller) {
            if (bigger.contains(value)) {
                overlap += 1;
            }
        }
        return overlap;
    }

    private List<String> buildReasons(int mutualFriends, int sharedActivityTypes, int interactionCount, boolean recentlyActive) {
        List<String> reasons = new ArrayList<>();
        if (mutualFriends > 0) {
            reasons.add(mutualFriends + (mutualFriends == 1 ? " mutual friend" : " mutual friends"));
        }
        if (sharedActivityTypes > 0) {
            reasons.add("Shared activity types");
        }
        if (interactionCount > 0) {
            reasons.add("Recent interactions");
        }
        if (recentlyActive) {
            reasons.add("Recently active");
        }
        if (reasons.isEmpty()) {
            reasons.add("New to your network");
        }
        return reasons;
    }

    private record ScoredSuggestion(
            UserIdName user,
            int score,
            int mutualFriends,
            int sharedActivityTypes,
            int interactionCount,
            boolean recentlyActive,
            List<String> reasons
    ) {
    }
}
