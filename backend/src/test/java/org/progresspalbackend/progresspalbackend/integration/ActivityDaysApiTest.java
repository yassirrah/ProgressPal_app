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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ActivityDaysApiTest {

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
    void activityDays_followTheViewersTimeZone() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType();
        LocalDate day = LocalDate.now(ZoneOffset.UTC).minusDays(3);
        // 23:30 UTC is already the next day two hours east.
        persistSession(me, type, day.atTime(23, 30).toInstant(ZoneOffset.UTC));

        mvc.perform(get("/api/me/activity-days").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].date").value(day.toString()))
                .andExpect(jsonPath("$[0].sessions").value(1));
        mvc.perform(get("/api/me/activity-days").param("zone", "Etc/GMT-2").header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$[0].date").value(day.plusDays(1).toString()));
        mvc.perform(get("/api/me/activity-days").param("zone", "Not/AZone").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].date").value(day.toString()));
    }

    @Test
    void profileStreak_countsEveryDay_andSurvivesUntilADayIsMissed() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType();
        Instant noon = LocalDate.now(ZoneOffset.UTC).atTime(12, 0).toInstant(ZoneOffset.UTC);
        // Eight days up to yesterday, then a gap: more than the profile's list of recent sessions.
        for (int daysAgo = 1; daysAgo <= 8; daysAgo++) {
            persistSession(me, type, noon.minusSeconds(daysAgo * 86_400L));
        }
        persistSession(me, type, noon.minusSeconds(10 * 86_400L));

        mvc.perform(get("/api/users/" + me.getId() + "/profile").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stats.currentStreakDays").value(8));
    }

    private User persistUser() {
        User u = new User();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        u.setUsername("user_" + suffix);
        u.setEmail("user_" + suffix + "@test.com");
        u.setPassword("password_" + suffix);
        return userRepo.save(u);
    }

    private ActivityType persistActivityType() {
        ActivityType t = new ActivityType();
        t.setName("Study_" + UUID.randomUUID());
        return activityTypeRepo.save(t);
    }

    private void persistSession(User user, ActivityType type, Instant startedAt) {
        Session s = new Session();
        s.setUser(user);
        s.setActivityType(type);
        s.setVisibility(Visibility.PRIVATE);
        s.setStartedAt(startedAt);
        s.setEndedAt(startedAt.plusSeconds(600));
        s.setTitle("t");
        sessionRepo.save(s);
    }
}
