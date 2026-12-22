package org.progresspalbackend.progresspalbackend.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.Friendship;
import org.progresspalbackend.progresspalbackend.repository.FriendRepository;
import org.progresspalbackend.progresspalbackend.domain.User;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MePlannedSessionApiTest {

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
    @Autowired UserRepository userRepo;
    @Autowired FriendRepository friendRepo;
    @Autowired org.progresspalbackend.progresspalbackend.service.PlannedSessionService plannedService;
    @Autowired org.progresspalbackend.progresspalbackend.repository.NotificationRepository notificationRepo;

    @BeforeEach
    void cleanDb() {
        notificationRepo.deleteAll();
        friendRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void plan_inviteRsvpAndReminder() throws Exception {
        User host = persistUser();
        User friend = persistUser();
        Friendship f = new Friendship();
        f.setUser(host);
        f.setFriend(friend);
        f.setCreatedAt(Instant.now());
        friendRepo.save(f);

        String when = Instant.now().plusSeconds(300).toString();
        String body = "{\"title\":\"Library night\",\"scheduledAt\":\"" + when + "\",\"friendIds\":[\"" + friend.getId() + "\"]}";
        String response = mvc.perform(post("/api/me/planned-sessions").header("X-User-Id", host.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.myStatus").value("HOST"))
                .andReturn().getResponse().getContentAsString();
        String id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();

        mvc.perform(get("/api/me/planned-sessions").header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].myStatus").value("INVITED"));

        mvc.perform(post("/api/me/planned-sessions/" + id + "/going").header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.myStatus").value("GOING"));

        plannedService.sendDueReminders();
        // The host and the friend who is going are each reminded, and a second sweep adds nothing.
        org.junit.jupiter.api.Assertions.assertEquals(java.util.Set.of(host.getId(), friend.getId()), remindedUsers());
        plannedService.sendDueReminders();
        org.junit.jupiter.api.Assertions.assertEquals(2, reminders().count());

        mvc.perform(delete("/api/me/planned-sessions/" + id).header("X-User-Id", friend.getId().toString()))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/me/planned-sessions/" + id).header("X-User-Id", host.getId().toString()))
                .andExpect(status().isNoContent());
    }

    @Test
    void plan_rejectsPastDatesAndStrangers() throws Exception {
        User host = persistUser();
        User stranger = persistUser();
        String future = Instant.now().plusSeconds(3600).toString();

        mvc.perform(post("/api/me/planned-sessions").header("X-User-Id", host.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"scheduledAt\":\"2020-01-01T00:00:00Z\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/me/planned-sessions").header("X-User-Id", host.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"scheduledAt\":\"" + future + "\",\"friendIds\":[\"" + stranger.getId() + "\"]}"))
                .andExpect(status().isForbidden());
    }

    private java.util.stream.Stream<org.progresspalbackend.progresspalbackend.domain.Notification> reminders() {
        return notificationRepo.findAll().stream()
                .filter(n -> n.getType().name().equals("PLANNED_SESSION_REMINDER"));
    }

    private java.util.Set<UUID> remindedUsers() {
        return reminders().map(n -> n.getRecipient().getId()).collect(java.util.stream.Collectors.toSet());
    }

    private User persistUser() {
        User u = new User();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        u.setUsername("user_" + suffix);
        u.setEmail("user_" + suffix + "@test.com");
        u.setPassword("password_" + suffix);
        return userRepo.save(u);
    }
}
