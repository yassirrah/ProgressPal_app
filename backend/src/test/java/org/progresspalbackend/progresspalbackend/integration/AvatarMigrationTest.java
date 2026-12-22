package org.progresspalbackend.progresspalbackend.integration;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.Base64;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** V25 moves photos that already exist, so it is checked against data written by the old schema. */
@Testcontainers
class AvatarMigrationTest {

    @Container
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:13-alpine");

    @Test
    void v25_movesUploadedPhotos_andLeavesEverythingElse() {
        flyway("24").migrate();
        JdbcTemplate jdbc = new JdbcTemplate(
                new DriverManagerDataSource(db.getJdbcUrl(), db.getUsername(), db.getPassword()));

        byte[] photo = new byte[2 * 1024 * 1024];
        new java.util.Random(1).nextBytes(photo);
        UUID uploaded = insert(jdbc, "uploaded", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(photo));
        UUID linked = insert(jdbc, "linked", "https://img.example/me.png");
        UUID broken = insert(jdbc, "broken", "data:image/png;base64,abc");
        UUID svg = insert(jdbc, "svg", "data:image/svg+xml;base64,PHN2Zz4=");
        UUID none = insert(jdbc, "none", null);

        flyway("latest").migrate();

        UUID avatarId = jdbc.queryForObject("SELECT id FROM user_avatar WHERE user_id = ?", UUID.class, uploaded);
        assertThat(photoOf(jdbc, uploaded)).isEqualTo("/api/avatars/" + avatarId);
        assertThat(jdbc.queryForObject("SELECT data FROM user_avatar WHERE id = ?", byte[].class, avatarId))
                .isEqualTo(photo);
        assertThat(jdbc.queryForObject("SELECT content_type FROM user_avatar WHERE id = ?", String.class, avatarId))
                .isEqualTo("image/jpeg");
        assertThat(photoOf(jdbc, linked)).isEqualTo("https://img.example/me.png");
        assertThat(photoOf(jdbc, broken)).isEqualTo("data:image/png;base64,abc");
        assertThat(photoOf(jdbc, svg)).isEqualTo("data:image/svg+xml;base64,PHN2Zz4=");
        assertThat(photoOf(jdbc, none)).isNull();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_avatar", Long.class)).isEqualTo(1);
    }

    private static Flyway flyway(String target) {
        return Flyway.configure()
                .dataSource(db.getJdbcUrl(), db.getUsername(), db.getPassword())
                .target(target)
                .load();
    }

    private static UUID insert(JdbcTemplate jdbc, String name, String profileImage) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users (id, username, email, password, profile_image, created_at) VALUES (?, ?, ?, 'x', ?, now())",
                id, name, name + "@test.com", profileImage);
        return id;
    }

    private static String photoOf(JdbcTemplate jdbc, UUID userId) {
        return jdbc.queryForObject("SELECT profile_image FROM users WHERE id = ?", String.class, userId);
    }
}
