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

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MeTimeZoneApiTest {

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
    void dateRangesChartsAndActiveDays_followTheViewersZone() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType("Reading");
        // Either side of midnight UTC; both are the 6th of January in Tokyo.
        sessionRepo.save(session(me, type, Instant.parse("2026-01-05T23:30:00Z"), 600));
        sessionRepo.save(session(me, type, Instant.parse("2026-01-06T00:30:00Z"), 600));

        mvc.perform(get("/api/me/dashboard/summary").header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$.activeDays").value(2));
        mvc.perform(get("/api/me/dashboard/summary").param("zone", "Asia/Tokyo")
                        .header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$.activeDays").value(1));

        for (String path : new String[]{"/api/me/sessions", "/api/me/dashboard/summary"}) {
            String count = path.endsWith("sessions") ? "$.totalElements" : "$.totalSessions";
            mvc.perform(get(path).param("from", "2026-01-06").param("to", "2026-01-06")
                            .header("X-User-Id", me.getId().toString()))
                    .andExpect(jsonPath(count).value(1));
            mvc.perform(get(path).param("from", "2026-01-06").param("to", "2026-01-06").param("zone", "Asia/Tokyo")
                            .header("X-User-Id", me.getId().toString()))
                    .andExpect(jsonPath(count).value(2));
        }

        mvc.perform(get("/api/me/dashboard/by-activity-type")
                        .param("from", "2026-01-06").param("to", "2026-01-06").param("zone", "Asia/Tokyo")
                        .header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$[0].totalSessions").value(2));

        mvc.perform(get("/api/me/dashboard/trends").param("bucket", "DAY").param("zone", "Asia/Tokyo")
                        .header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$.durationSeries.length()").value(1))
                .andExpect(jsonPath("$.durationSeries[0].bucketStart").value("2026-01-06"))
                .andExpect(jsonPath("$.durationSeries[0].totalDurationSeconds").value(1200));
    }

    @Test
    void weeklyTarget_startsTheWeekAtMidnightInTheViewersZone() throws Exception {
        User me = persistUser();
        ActivityType type = persistActivityType("Reading");
        ZoneId zone = ZoneId.of("Pacific/Kiritimati");
        LocalDate monday = LocalDate.now(zone).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Instant weekStart = monday.atStartOfDay(zone).toInstant();
        sessionRepo.save(session(me, type, weekStart.plusSeconds(1), 100));
        sessionRepo.save(session(me, type, weekStart.minusSeconds(3600), 5000));

        mvc.perform(get("/api/me/weekly-target").param("zone", zone.getId())
                        .header("X-User-Id", me.getId().toString()))
                .andExpect(jsonPath("$.weekStart").value(monday.toString()))
                .andExpect(jsonPath("$.weekSeconds").value(100));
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
