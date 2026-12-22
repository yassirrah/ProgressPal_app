package org.progresspalbackend.progresspalbackend.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.repository.UserAvatarRepository;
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

import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AvatarApiTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 1, 2, 3};
    private static final String PNG_UPLOAD = upload("image/png", PNG);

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
    @Autowired UserAvatarRepository avatarRepo;

    @BeforeEach
    void cleanDb() {
        userRepo.deleteAll();
    }

    @Test
    void upload_storesShortUrl_andServesTheSameBytesWithoutLogin() throws Exception {
        User user = persistUser();

        setPhoto(user, PNG_UPLOAD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImage").value(matchesPattern("/api/avatars/[0-9a-f-]{36}")));

        mvc.perform(get(photoOf(user)))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(PNG))
                .andExpect(header().string("Cache-Control", containsString("immutable")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    void sendingTheSameValueKeepsThePhoto_andANewUploadReplacesIt() throws Exception {
        User user = persistUser();
        setPhoto(user, PNG_UPLOAD);
        String first = photoOf(user);

        setPhoto(user, first).andExpect(status().isOk());
        assertThat(photoOf(user)).isEqualTo(first);

        setPhoto(user, upload("image/jpeg", new byte[]{1, 2, 3})).andExpect(status().isOk());
        assertThat(photoOf(user)).isNotEqualTo(first);
        mvc.perform(get(first)).andExpect(status().isNotFound());
        assertThat(avatarRepo.count()).isEqualTo(1);
    }

    @Test
    void removingThePhotoOrSwitchingToAWebAddressDeletesTheStoredImage() throws Exception {
        User user = persistUser();

        setPhoto(user, PNG_UPLOAD);
        setPhoto(user, "https://img.example/me.png").andExpect(status().isOk());
        assertThat(photoOf(user)).isEqualTo("https://img.example/me.png");
        assertThat(avatarRepo.count()).isZero();

        setPhoto(user, PNG_UPLOAD);
        setPhoto(user, "").andExpect(status().isOk());
        assertThat(photoOf(user)).isNull();
        assertThat(avatarRepo.count()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "data:image/svg+xml;base64,PHN2Zz4=",
            "data:text/html;base64,PGI+",
            "data:image/png;base64,not base64!",
            "data:image/png;base64,",
            "javascript:alert(1)",
            "/api/avatars/00000000-0000-0000-0000-000000000000",
    })
    void invalidPhoto_returns400_andKeepsTheOldOne(String value) throws Exception {
        User user = persistUser();
        setPhoto(user, PNG_UPLOAD);
        String before = photoOf(user);

        setPhoto(user, value).andExpect(status().isBadRequest());

        assertThat(photoOf(user)).isEqualTo(before);
        mvc.perform(get(before)).andExpect(status().isOk());
    }

    @Test
    void photoOverTwoMegabytes_returns400() throws Exception {
        setPhoto(persistUser(), upload("image/png", new byte[2 * 1024 * 1024 + 1]))
                .andExpect(status().isBadRequest());
    }

    @Test
    void signupWithAnUploadedPhoto_storesItTheSameWay() throws Exception {
        mvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("username", "snap", "email", "snap@test.com",
                                "password", "Passw0rd!", "profileImage", PNG_UPLOAD))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.profileImage").value(matchesPattern("/api/avatars/[0-9a-f-]{36}")));
    }

    private static String upload(String type, byte[] bytes) {
        return "data:" + type + ";base64," + Base64.getEncoder().encodeToString(bytes);
    }

    private ResultActions setPhoto(User user, String value) throws Exception {
        return mvc.perform(patch("/api/me/account")
                .header("X-User-Id", user.getId().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("profileImage", value))));
    }

    private String photoOf(User user) {
        return userRepo.findById(user.getId()).orElseThrow().getProfileImage();
    }

    private User persistUser() {
        User user = new User();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        user.setUsername("photo_" + suffix);
        user.setEmail("photo_" + suffix + "@test.com");
        user.setPassword("x");
        user.setCreatedAt(Instant.now());
        return userRepo.save(user);
    }
}
