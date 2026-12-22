package org.progresspalbackend.progresspalbackend.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class UserSignupApiTest {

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
    void userListLookupAndUpdateEndpointsAreGone() throws Exception {
        User other = persistUser();
        User me = persistUser();
        String auth = me.getId().toString();

        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/{id}", other.getId())).andExpect(status().isUnauthorized());

        mvc.perform(get("/api/users").header("X-User-Id", auth)).andExpect(status().isMethodNotAllowed());
        mvc.perform(get("/api/users/{id}", other.getId()).header("X-User-Id", auth)).andExpect(status().isNotFound());
        mvc.perform(put("/api/users/{id}", me.getId()).header("X-User-Id", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("renamed", "renamed@test.com", "newpass123")))
                .andExpect(status().isNotFound());
        assertThat(userRepo.findById(me.getId()).orElseThrow().getPassword()).isEqualTo("x");
    }

    @Test
    void signup_validInput_trimsUsernameAndHashesPassword() throws Exception {
        signup(" newbie ", "newbie@test.com", "Passw0rd!")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("newbie"));
        assertThat(userRepo.findAll().get(0).getPassword()).startsWith("$2");
    }

    @ParameterizedTest
    @CsvSource({
            "'',           ok@test.com,   Passw0rd!, username: is required",
            "'   ',        ok@test.com,   Passw0rd!, username: is required",
            "ok,           '',            Passw0rd!, email: is required",
            "ok,           not-an-email,  Passw0rd!, email: must be a valid email address",
            "ok,           ok@test.com,   '',        password is required",
            "ok,           ok@test.com,   short12,   password must be at least 8 characters",
    })
    void signup_invalidInput_returns400(String username, String email, String password, String message) throws Exception {
        signup(username, email, password)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(message));
        assertThat(userRepo.count()).isZero();
    }

    @Test
    void signup_missingFieldsOrTooLong_returns400() throws Exception {
        mvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        signup("a".repeat(51), "ok@test.com", "Passw0rd!").andExpect(status().isBadRequest());
        // 40 characters but 80 bytes: over what BCrypt can use.
        signup("ok", "ok@test.com", "\u00e9".repeat(40))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("password is too long"));
    }

    @Test
    void signup_duplicateIgnoringCase_returns409_andOriginalOwnerCanStillLogIn() throws Exception {
        signup("Ann", "ann@test.com", "Passw0rd!").andExpect(status().isCreated());

        signup("other", "ANN@test.com", "Attack3r!")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("email already exists"));
        signup("ANN", "other@test.com", "Attack3r!")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("username already exists"));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "ann@test.com", "password", "Passw0rd!"))))
                .andExpect(status().isOk());
    }

    private ResultActions signup(String username, String email, String password) throws Exception {
        return mvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON)
                .content(body(username, email, password)));
    }

    private String body(String username, String email, String password) throws Exception {
        return objectMapper.writeValueAsString(Map.of("username", username, "email", email, "password", password));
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
