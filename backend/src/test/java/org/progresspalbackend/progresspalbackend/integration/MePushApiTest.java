package org.progresspalbackend.progresspalbackend.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.repository.PushSubscriptionRepository;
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

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MePushApiTest {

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
    @Autowired PushSubscriptionRepository pushRepo;
    @Autowired UserRepository userRepo;

    @BeforeEach
    void cleanDb() {
        pushRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void config_reportsDisabledWithoutVapidKeys() throws Exception {
        User me = persistUser();
        mvc.perform(get("/api/me/push/config").header("X-User-Id", me.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));
    }

    @Test
    void subscribeAndUnsubscribe_roundTrip_andRejectsBadPayload() throws Exception {
        User me = persistUser();
        String body = "{\"endpoint\":\"https://push.example/abc\",\"keys\":{\"p256dh\":\"k1\",\"auth\":\"a1\"}}";

        mvc.perform(post("/api/me/push/subscriptions").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNoContent());
        // idempotent for the same endpoint
        mvc.perform(post("/api/me/push/subscriptions").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(1, pushRepo.findByUserId(me.getId()).size());

        mvc.perform(post("/api/me/push/subscriptions").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"endpoint\":\"\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(delete("/api/me/push/subscriptions").header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"endpoint\":\"https://push.example/abc\"}"))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(0, pushRepo.findByUserId(me.getId()).size());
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
