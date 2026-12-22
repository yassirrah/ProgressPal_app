package org.progresspalbackend.progresspalbackend.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class SessionNoteApiTest {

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
    @Autowired ObjectMapper json;
    @Autowired UserRepository userRepo;
    @Autowired ActivityTypeRepository typeRepo;
    @Autowired SessionRepository sessionRepo;
    @Autowired PlatformTransactionManager txManager;

    UUID userId;
    UUID plainTypeId;

    @BeforeEach
    void setup() {
        sessionRepo.deleteAll();
        typeRepo.deleteAll();
        userRepo.deleteAll();

        User user = new User();
        user.setUsername("note_owner");
        user.setEmail("note@owner.com");
        user.setPassword("pw");
        user.setCreatedAt(Instant.now());
        userId = userRepo.save(user).getId();

        ActivityType plain = new ActivityType();
        plain.setName("Reading");
        plain.setCustom(false);
        plainTypeId = typeRepo.save(plain).getId();
    }

    @Test
    void owner_canSaveAndClearNote_whileLiveAndAfterStop() throws Exception {
        UUID id = persistSession(userId, null).getId();

        saveNote(id, userId, "  halfway there ").andExpect(status().isNoContent());
        assertThat(noteOf(id)).isEqualTo("halfway there");

        mvc.perform(patch("/api/sessions/{id}/stop", id).header("X-User-Id", userId.toString()))
                .andExpect(status().isOk());
        assertThat(noteOf(id)).isEqualTo("halfway there");

        saveNote(id, userId, "felt good").andExpect(status().isNoContent());
        assertThat(noteOf(id)).isEqualTo("felt good");

        saveNote(id, userId, "  ").andExpect(status().isNoContent());
        assertThat(noteOf(id)).isNull();
    }

    @Test
    void note_rejectsOtherUsersAnonymousAndTooLong() throws Exception {
        UUID id = persistSession(userId, "mine").getId();

        saveNote(id, persistUser("other").getId(), "hacked").andExpect(status().isForbidden());
        mvc.perform(patch("/api/sessions/{id}/note", id)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"note\":\"x\"}"))
                .andExpect(status().isUnauthorized());
        saveNote(id, userId, "a".repeat(2001)).andExpect(status().isBadRequest());
        saveNote(UUID.randomUUID(), userId, "x").andExpect(status().isNotFound());
        assertThat(noteOf(id)).isEqualTo("mine");
    }

    @Test
    void note_isReturnedToOwnerOnly() throws Exception {
        persistSession(userId, "private thoughts");

        mvc.perform(get("/api/users/{id}/sessions", userId).header("X-User-Id", userId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].description").value("private thoughts"));
        mvc.perform(get("/api/users/{id}/sessions", userId)
                        .header("X-User-Id", persistUser("viewer").getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").exists())
                .andExpect(content().string(not(containsString("private thoughts"))));
    }

    /** An autosave that read the session before a stop must not bring the session back to life. */
    @Test
    void noteSave_overlappingAStop_keepsTheSessionStopped() {
        UUID id = persistSession(userId, null).getId();
        TransactionTemplate outer = new TransactionTemplate(txManager);
        TransactionTemplate inner = new TransactionTemplate(txManager);
        inner.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);

        outer.executeWithoutResult(tx -> {
            Session stale = sessionRepo.findById(id).orElseThrow();
            inner.executeWithoutResult(stop ->
                    sessionRepo.findById(id).orElseThrow().setEndedAt(Instant.now()));
            stale.setDescription("typed while stopping");
        });

        Session after = sessionRepo.findById(id).orElseThrow();
        assertThat(after.getEndedAt()).isNotNull();
        assertThat(after.getDescription()).isEqualTo("typed while stopping");
    }

    private ResultActions saveNote(UUID sessionId, UUID actorId, String note) throws Exception {
        return mvc.perform(patch("/api/sessions/{id}/note", sessionId)
                .header("X-User-Id", actorId.toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("note", note))));
    }

    private String noteOf(UUID sessionId) {
        return sessionRepo.findById(sessionId).orElseThrow().getDescription();
    }

    private Session persistSession(UUID ownerId, String note) {
        Session session = new Session();
        session.setUser(userRepo.findById(ownerId).orElseThrow());
        session.setActivityType(typeRepo.findById(plainTypeId).orElseThrow());
        session.setStartedAt(Instant.now().minusSeconds(600));
        session.setVisibility(Visibility.PUBLIC);
        session.setDescription(note);
        return sessionRepo.save(session);
    }

    private User persistUser(String name) {
        User user = new User();
        user.setUsername(name);
        user.setEmail(name + "@test.com");
        user.setPassword("pw");
        user.setCreatedAt(Instant.now());
        return userRepo.save(user);
    }
}
