package org.progresspalbackend.progresspalbackend.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.progresspalbackend.progresspalbackend.domain.User;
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

import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class UserUpdateAuthApiTest {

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
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepo;
    @Autowired SessionRepository sessionRepo;

    @BeforeEach
    void cleanDb() {
        sessionRepo.deleteAll();
        userRepo.deleteAll();
    }

    @Test
    void update_user_without_auth_returns401() throws Exception {
        User victim = persistUser();

        mvc.perform(put("/api/users/{id}", victim.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("hacked")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void update_other_user_returns403() throws Exception {
        User victim = persistUser();
        User attacker = persistUser();

        mvc.perform(put("/api/users/{id}", victim.getId())
                        .header("X-User-Id", attacker.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("hacked")))
                .andExpect(status().isForbidden());
    }

    @Test
    void update_self_succeeds() throws Exception {
        User me = persistUser();

        mvc.perform(put("/api/users/{id}", me.getId())
                        .header("X-User-Id", me.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("renamed_" + UUID.randomUUID().toString().substring(0, 6))))
                .andExpect(status().isOk());
    }

    @Test
    void list_users_without_auth_returns401() throws Exception {
        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
    }

    private String body(String username) throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        return objectMapper.writeValueAsString(Map.of(
                "username", username,
                "email", "new_" + suffix + "@test.com",
                "password", "newpass123"
        ));
    }

    private User persistUser() {
        User u = new User();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        u.setUsername("u_" + suffix);
        u.setEmail("u_" + suffix + "@test.com");
        u.setPassword("x");
        return userRepo.save(u);
    }
}
