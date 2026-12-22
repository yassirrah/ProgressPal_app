package org.progresspalbackend.progresspalbackend.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MeWeeklyTargetApiTest {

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

    @BeforeEach
    void cleanDb() {
        sessionRepo.deleteAll();
        activityTypeRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void weeklyTarget_defaultsToNull_thenCanBeSetAndCleared() throws Exception {
        User me = persistUser();

        mvc.perform(get("/api/me/weekly-target").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetMinutes").doesNotExist())
                .andExpect(jsonPath("$.weekSeconds").value(0));

        mvc.perform(put("/api/me/weekly-target").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"targetMinutes\":600}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetMinutes").value(600));

        mvc.perform(put("/api/me/weekly-target").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"targetMinutes\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetMinutes").doesNotExist());
    }

    @Test
    void weeklyTarget_countsThisWeeksSessions_andRejectsInvalidTargets() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType("Reading");
        sessionRepo.save(session(me, type, java.time.LocalDate.now(java.time.ZoneOffset.UTC).atStartOfDay().toInstant(java.time.ZoneOffset.UTC).plusSeconds(1), 1800));
        sessionRepo.save(session(me, type, Instant.parse("2020-01-01T10:00:00Z"), 5000)); // old week

        mvc.perform(get("/api/me/weekly-target").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weekSeconds").value(1800));

        mvc.perform(put("/api/me/weekly-target").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"targetMinutes\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/me/weekly-target").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"targetMinutes\":99999999}"))
                .andExpect(status().isBadRequest());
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
        s.setVisibility(Visibility.PRIVATE);
        s.setStartedAt(startedAt);
        s.setEndedAt(startedAt.plusSeconds(durationSeconds));
        s.setTitle("t");
        return s;
    }
}
