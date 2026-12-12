package org.progresspalbackend.progresspalbackend.integration;

import org.junit.jupiter.api.Test;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The security chain denies by default: endpoints that are not explicitly listed as public
 * require authentication, and the explicit public ones stay reachable.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class SecurityDefaultDenyApiTest {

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

    @Autowired
    MockMvc mvc;

    @Test
    void unlistedEndpointsRequireLogin() throws Exception {
        UUID id = UUID.randomUUID();
        mvc.perform(get("/api/sessions/{id}/comments", id)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/sessions/{id}/comments", id).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/sessions/{id}/likes", id)).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/sessions/{id}/likes", id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/sessions/{id}/likes", id)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/not-a-real-endpoint")).andExpect(status().isUnauthorized());
    }

    @Test
    void explicitlyPublicEndpointsStayPublic() throws Exception {
        mvc.perform(get("/api/ping")).andExpect(status().isOk());
        mvc.perform(get("/api/users/search").param("q", "x")).andExpect(status().isOk());
    }
}
