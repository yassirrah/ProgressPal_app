package org.progresspalbackend.progresspalbackend.integration;

import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequest;
import org.progresspalbackend.progresspalbackend.domain.SessionJoinRequestStatus;
import org.progresspalbackend.progresspalbackend.repository.SessionJoinRequestRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
import org.progresspalbackend.progresspalbackend.domain.Friendship;
import org.progresspalbackend.progresspalbackend.domain.MetricKind;
import org.progresspalbackend.progresspalbackend.domain.ReactionType;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.SessionComment;
import org.progresspalbackend.progresspalbackend.domain.SessionReaction;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.progresspalbackend.progresspalbackend.repository.ActivityTypeRepository;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionCommentRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionReactionRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Testcontainers
@AutoConfigureMockMvc
public class FeedApiTest {

    @Container
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:13-alpine")
            .withDatabaseName("progresspal")
            .withUsername("postgres")
            .withPassword("postgres");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", db::getJdbcUrl);
        r.add("spring.datasource.username", db::getUsername);
        r.add("spring.datasource.password", db::getPassword);
        r.add("spring.flyway.enabled", () -> "true");
        r.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired
    SessionRepository sessionRepo;
    @Autowired
    ActivityTypeRepository activityTypeRepo;
    @Autowired
    UserRepository userRepo;
    @Autowired
    FriendRepository friendRepo;
    @Autowired
    SessionReactionRepository reactionRepo;
    @Autowired
    SessionCommentRepository commentRepo;
    @Autowired
    SessionJoinRequestRepository joinRequestRepo;

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ObjectMapper objectMapper;

    @BeforeEach
    void cleanDb() {
        reactionRepo.deleteAll();
        joinRequestRepo.deleteAll();
        commentRepo.deleteAllInBatch();
        sessionRepo.deleteAll();
        friendRepo.deleteAll();
        activityTypeRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void feed_returnsOnlyFriendsPublicSessions_orderedDesc() throws  Exception{

        User viewer = persistUser();
        User friendA = persistUser();
        User friendB = persistUser();
        User stranger = persistUser();
        friendA.setProfileImage("https://cdn.test/profiles/friend-a.png");
        friendA = userRepo.save(friendA);

        ActivityType t1 = persistActivityType("Study");
        ActivityType t2 = persistActivityType("Gym");
        ActivityType t3 = persistActivityType("Chess");
        t1.setMetricKind(MetricKind.INTEGER);
        t1.setMetricLabel("games");
        t1 = activityTypeRepo.save(t1);

        // friendship in both possible directions should be respected
        friendRepo.save(friendship(viewer, friendA));
        friendRepo.save(friendship(friendB, viewer));

        Session pub1 = sessionRepo.save(session(friendA, t1, Visibility.PUBLIC, Instant.parse("2026-01-01T10:00:00Z")));
        pub1.setMetricValue(new BigDecimal("10"));
        pub1 = sessionRepo.save(pub1);

        // friend private (should not appear)
        sessionRepo.save(session(friendA, t2, Visibility.PRIVATE, Instant.parse("2026-01-03T10:00:00Z")));

        // friend public (newest)
        Session pub2 = sessionRepo.save(session(friendB, t2, Visibility.PUBLIC, Instant.parse("2026-01-04T10:00:00Z")));
        Session paused = session(friendA, t1, Visibility.PUBLIC, Instant.parse("2026-01-06T10:00:00Z"));
        paused.setPausedAt(Instant.parse("2026-01-06T11:00:00Z"));
        paused.setPausedDurationSeconds(300L);
        paused = sessionRepo.save(paused);

        // stranger public (should not appear even if public)
        sessionRepo.save(session(stranger, t3, Visibility.PUBLIC, Instant.parse("2026-01-05T10:00:00Z")));

        mockMvc.perform(get("/api/feed")
                .header("X-User-Id", viewer.getId().toString())
                .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                // order desc: paused then pub2 then pub1
                .andExpect(jsonPath("$.content[0].id").value(paused.getId().toString()))
                .andExpect(jsonPath("$.content[1].id").value(pub2.getId().toString()))
                .andExpect(jsonPath("$.content[2].id").value(pub1.getId().toString()))
                // sanity fields
                .andExpect(jsonPath("$.content[0].visibility").value("PUBLIC"))
                .andExpect(jsonPath("$.content[1].visibility").value("PUBLIC"))
                .andExpect(jsonPath("$.content[0].userId").exists())
                .andExpect(jsonPath("$.content[0].username").exists())
                .andExpect(jsonPath("$.content[0].profileImage").value("https://cdn.test/profiles/friend-a.png"))
                .andExpect(jsonPath("$.content[0].activityTypeId").exists())
                .andExpect(jsonPath("$.content[0].activityTypeName").exists())
                .andExpect(jsonPath("$.content[0].paused").value(true))
                .andExpect(jsonPath("$.content[0].ongoing").value(false))
                .andExpect(jsonPath("$.content[0].pausedAt").exists())
                .andExpect(jsonPath("$.content[0].pausedDurationSeconds").value(300))
                .andExpect(jsonPath("$.content[1].paused").value(false))
                .andExpect(jsonPath("$.content[1].ongoing").value(true))
                .andExpect(jsonPath("$.content[2].metricValue").value(10))
                .andExpect(jsonPath("$.content[2].metricLabel").value("games"));
    }

    @Test
    void feed_includesFriendsVisibility_forFriendsOnly() throws Exception {
        User viewer = persistUser();
        User friend = persistUser();
        User stranger = persistUser();
        ActivityType type = persistActivityType("Study");

        friendRepo.save(friendship(viewer, friend));

        Session friendOnly = sessionRepo.save(session(friend, type, Visibility.FRIENDS, Instant.parse("2026-01-03T10:00:00Z")));
        Session friendPublic = sessionRepo.save(session(friend, type, Visibility.PUBLIC, Instant.parse("2026-01-02T10:00:00Z")));
        sessionRepo.save(session(friend, type, Visibility.PRIVATE, Instant.parse("2026-01-01T10:00:00Z")));
        sessionRepo.save(session(stranger, type, Visibility.FRIENDS, Instant.parse("2026-01-04T10:00:00Z")));

        mockMvc.perform(get("/api/feed")
                        .header("X-User-Id", viewer.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].id").value(friendOnly.getId().toString()))
                .andExpect(jsonPath("$.content[1].id").value(friendPublic.getId().toString()))
                .andExpect(jsonPath("$.content[0].visibility").value("FRIENDS"))
                .andExpect(jsonPath("$.content[1].visibility").value("PUBLIC"));
    }

    @Test
    void feed_includesBoundedSocialSummariesForMultipleSessions() throws Exception {
        User viewer = persistUser();
        User friend = persistUser();
        User other = persistUser();
        ActivityType type = persistActivityType("Study");

        friendRepo.save(friendship(viewer, friend));
        Session newer = sessionRepo.save(session(friend, type, Visibility.PUBLIC, Instant.parse("2026-01-04T10:00:00Z")));
        Session older = sessionRepo.save(session(friend, type, Visibility.PUBLIC, Instant.parse("2026-01-03T10:00:00Z")));

        persistLike(newer, viewer);
        persistLike(newer, other);
        persistLike(older, other);
        persistComment(newer, other, "top-level");
        persistComment(newer, viewer, "reply");
        persistComment(older, other, "older comment");

        mockMvc.perform(get("/api/feed")
                        .header("X-User-Id", viewer.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].id").value(newer.getId().toString()))
                .andExpect(jsonPath("$.content[0].likesCount").value(2))
                .andExpect(jsonPath("$.content[0].likedByMe").value(true))
                .andExpect(jsonPath("$.content[0].commentCount").value(2))
                .andExpect(jsonPath("$.content[1].id").value(older.getId().toString()))
                .andExpect(jsonPath("$.content[1].likesCount").value(1))
                .andExpect(jsonPath("$.content[1].likedByMe").value(false))
                .andExpect(jsonPath("$.content[1].commentCount").value(1));
    }

    @Test
    void feedAndMySessions_countThePeopleInTheRoom() throws Exception {
        User viewer = persistUser();
        User host = persistUser();
        User guest = persistUser();
        ActivityType type = persistActivityType("Study");
        friendRepo.save(friendship(viewer, host));
        Session room = sessionRepo.save(session(host, type, Visibility.PUBLIC, Instant.parse("2026-01-04T10:00:00Z")));
        Session alone = sessionRepo.save(session(host, type, Visibility.PUBLIC, Instant.parse("2026-01-03T10:00:00Z")));
        persistJoinRequest(room, guest, SessionJoinRequestStatus.ACCEPTED);
        persistJoinRequest(room, viewer, SessionJoinRequestStatus.ACCEPTED);
        persistJoinRequest(room, persistUser(), SessionJoinRequestStatus.PENDING);
        persistJoinRequest(room, persistUser(), SessionJoinRequestStatus.LEFT);

        mockMvc.perform(get("/api/feed").header("X-User-Id", viewer.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(room.getId().toString()))
                .andExpect(jsonPath("$.content[0].participantCount").value(3))
                .andExpect(jsonPath("$.content[1].id").value(alone.getId().toString()))
                .andExpect(jsonPath("$.content[1].participantCount").value(1));

        // A guest's own linked session reports the room they are in.
        Session linked = session(guest, type, Visibility.PRIVATE, Instant.parse("2026-01-04T10:05:00Z"));
        linked.setHostSession(room);
        sessionRepo.save(linked);

        mockMvc.perform(get("/api/me/sessions").header("X-User-Id", guest.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].participantCount").value(3));
        mockMvc.perform(get("/api/me/sessions").header("X-User-Id", host.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].participantCount").value(3))
                .andExpect(jsonPath("$.content[1].participantCount").value(1));
    }

    private void persistJoinRequest(Session session, User requester, SessionJoinRequestStatus status) {
        SessionJoinRequest request = new SessionJoinRequest();
        request.setSession(session);
        request.setRequester(requester);
        request.setStatus(status);
        request.setCreatedAt(Instant.parse("2026-01-04T10:01:00Z"));
        joinRequestRepo.save(request);
    }

    private User persistUser(){
        User u = new User();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        u.setUsername("user_" + suffix);
        u.setEmail("user_" + suffix + "@test.com");
        u.setPassword("password_" + suffix);
        return userRepo.save(u);
    }

    private ActivityType persistActivityType(String baseName) {
        ActivityType t = new ActivityType();
        t.setName(baseName + "_" + UUID.randomUUID());
        return activityTypeRepo.save(t);
    }

    private Session session(User user, ActivityType type, Visibility visibility, Instant startedAt){
        Session s = new Session();
        s.setUser(user);
        s.setActivityType(type);
        s.setVisibility(visibility);
        s.setStartedAt(startedAt);
        s.setEndedAt(null);
        s.setTitle("t");
        return s;
    }

    private Friendship friendship(User user, User friend) {
        Friendship f = new Friendship();
        f.setUser(user);
        f.setFriend(friend);
        f.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));
        return f;
    }

    private SessionReaction persistLike(Session session, User user) {
        SessionReaction reaction = new SessionReaction();
        reaction.setSession(session);
        reaction.setUser(user);
        reaction.setType(ReactionType.LIKE);
        reaction.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));
        return reactionRepo.save(reaction);
    }

    private SessionComment persistComment(Session session, User author, String content) {
        SessionComment comment = new SessionComment();
        comment.setSession(session);
        comment.setAuthor(author);
        comment.setContent(content);
        comment.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));
        return commentRepo.save(comment);
    }
}
