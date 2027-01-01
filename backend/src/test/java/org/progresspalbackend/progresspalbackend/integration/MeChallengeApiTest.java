package org.progresspalbackend.progresspalbackend.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
import org.progresspalbackend.progresspalbackend.domain.Friendship;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.domain.Session;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.progresspalbackend.progresspalbackend.repository.ActivityTypeRepository;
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

import java.time.Instant;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MeChallengeApiTest {

    @Container
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:13-alpine")
            .withDatabaseName("progresspal")
            .withUsername("progress")
            .withPassword("progress");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", db::getJdbcUrl);
        registry.add("spring.datasource.username", db::getUsername);
        registry.add("spring.datasource.password", db::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired MockMvc mvc;
    @Autowired SessionRepository sessionRepo;
    @Autowired ActivityTypeRepository activityTypeRepo;
    @Autowired UserRepository userRepo;
    @Autowired FriendRepository friendRepo;

    @BeforeEach
    void cleanDb() {
        sessionRepo.deleteAll();
        friendRepo.deleteAll();
        activityTypeRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void challenge_inviteAcceptAndLeaderboard() throws Exception {
        User me = persistUser();
        User friend = persistUser();
        User stranger = persistUser();
        Friendship f = new Friendship();
        f.setUser(me);
        f.setFriend(friend);
        f.setCreatedAt(Instant.now());
        friendRepo.save(f);
        ActivityType type = persistActivityType("Study");
        sessionRepo.save(session(me, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).atStartOfDay().toInstant(java.time.ZoneOffset.UTC).plusSeconds(1), 1200));
        sessionRepo.save(session(friend, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).atStartOfDay().toInstant(java.time.ZoneOffset.UTC).plusSeconds(1), 3600));

        // Private time stays off the leaderboard...
        Session secret = session(friend, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).atStartOfDay().toInstant(java.time.ZoneOffset.UTC).plusSeconds(1), 5000);
        secret.setVisibility(Visibility.PRIVATE);
        sessionRepo.save(secret);
        // ...but time in a friend's room counts, although it is stored as private.
        Session room = sessionRepo.save(session(me, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).minusDays(30).atStartOfDay().toInstant(java.time.ZoneOffset.UTC), 60));
        Session inRoom = session(friend, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).atStartOfDay().toInstant(java.time.ZoneOffset.UTC).plusSeconds(1), 100);
        inRoom.setVisibility(Visibility.PRIVATE);
        inRoom.setHostSession(room);
        sessionRepo.save(inRoom);

        String body = "{\"title\":\"Study week\",\"durationDays\":7,\"friendIds\":[\"" + friend.getId() + "\"]}";
        String response = mvc.perform(post("/api/me/challenges").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.myStatus").value("JOINED"))
                .andExpect(jsonPath("$.state").value("ACTIVE"))
                .andReturn().getResponse().getContentAsString();
        String id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();

        // Invited friends are not ranked until they accept.
        mvc.perform(get("/api/me/challenges/" + id).header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.myStatus").value("INVITED"));

        mvc.perform(post("/api/me/challenges/" + id + "/accept").header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.standings[0].username").value(friend.getUsername()))
                .andExpect(jsonPath("$.standings[0].focusSeconds").value(3700))
                .andExpect(jsonPath("$.standings[0].rank").value(1))
                .andExpect(jsonPath("$.standings[1].focusSeconds").value(1200));

        mvc.perform(get("/api/me/challenges/" + id).header("X-User-Id", stranger.getId().toString()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/me/challenges").header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id));
    }

    @Test
    void challenge_rejectsStrangersAndBadInput() throws Exception {
        User me = persistUser();
        User stranger = persistUser();

        mvc.perform(post("/api/me/challenges").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"friendIds\":[\"" + stranger.getId() + "\"]}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/me/challenges").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"  \"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/me/challenges").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"ok\",\"durationDays\":5}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void challenge_daysFollowTheCreatorsZone_forEveryViewer() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType("Study");
        java.time.ZoneId zone = java.time.ZoneId.of("Pacific/Kiritimati");
        java.time.LocalDate today = java.time.LocalDate.now(zone);
        Instant midnight = today.atStartOfDay(zone).toInstant();
        sessionRepo.save(session(me, type, midnight.plusSeconds(1), 300));
        sessionRepo.save(session(me, type, midnight.minusSeconds(3600), 5000)); // the day before it started

        String response = mvc.perform(post("/api/me/challenges").param("zone", zone.getId())
                        .header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"Far east\",\"durationDays\":3}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.startsOn").value(today.toString()))
                .andReturn().getResponse().getContentAsString();
        String id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();

        mvc.perform(get("/api/me/challenges/" + id).header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$.state").value("ACTIVE"))
                .andExpect(jsonPath("$.standings[0].focusSeconds").value(300));
    }

    private User persistUser() {
        User u = new User();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        u.setUsername("user_" + suffix);
        u.setEmail("user_" + suffix + "@test.com");
        u.setPassword("password_" + suffix);
        return userRepo.save(u);
    }

    private ActivityType persistActivityType(String base) {
        ActivityType t = new ActivityType();
        t.setName(base + "_" + UUID.randomUUID());
        return activityTypeRepo.save(t);
    }

    private Session session(User user, ActivityType type, Instant startedAt, long durationSeconds) {
        Session s = new Session();
        s.setUser(user);
        s.setActivityType(type);
        s.setVisibility(Visibility.FRIENDS);
        s.setStartedAt(startedAt);
        s.setEndedAt(startedAt.plusSeconds(durationSeconds));
        s.setTitle("t");
        return s;
    }
}
