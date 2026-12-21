package org.progresspalbackend.progresspalbackend.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 50, unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @Column
    private String password;

    private String profileImage;
    private String bio;
    private String authProvider;
    private String authSubject;
    private String authIssuer;

    @Column(name = "weekly_target_minutes")
    private Integer weeklyTargetMinutes;

    private Instant createdAt = Instant.now();
    private Instant updatedAt;
}
