package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.user.UserAccountUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserCreateDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserSearchResultDto;
import org.progresspalbackend.progresspalbackend.mapper.UserMapper;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private static final int MIN_PASSWORD_LENGTH = 8;
    /** BCrypt only uses the first 72 bytes. */
    private static final int MAX_PASSWORD_BYTES = 72;

    private final UserRepository repo;
    private final UserMapper mapper;
    private final PasswordEncoder passwordEncoder;
    private final AvatarService avatarService;

    @Transactional
    public UserDto create(UserCreateDto dto) {
        String username = dto.username().trim();
        String email = dto.email();
        validateNewPassword(dto.password());
        if (repo.existsByUsernameIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "username already exists");
        }
        // Login looks emails up ignoring case, so a second account differing only in case would break it.
        if (repo.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email already exists");
        }

        User entity = mapper.toEntity(dto);
        entity.setUsername(username);
        entity.setPassword(passwordEncoder.encode(dto.password()));
        entity.setCreatedAt(Instant.now());
        entity.setProfileImage(null);
        User saved = repo.save(entity);
        saved.setProfileImage(avatarService.apply(saved, dto.profileImage()));
        return mapper.toDto(repo.save(saved));
    }

    public List<UserSearchResultDto> searchByUsername(String query) {
        String normalized = query == null ? "" : query.trim();
        if (normalized.isBlank()) {
            return List.of();
        }

        return repo.findTop10ByUsernameContainingIgnoreCaseOrderByUsernameAsc(normalized).stream()
                .map(mapper::toSearchResultDto)
                .toList();
    }

    public UserDto getAccount(UUID userId) {
        return repo.findById(userId)
                .map(mapper::toDto)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    @Transactional
    public UserDto updateAccount(UUID userId, UserAccountUpdateDto dto) {
        if (dto == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Request body is required");
        }

        User existing = repo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (dto.username() != null) {
            String username = dto.username().trim();
            if (username.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "username cannot be blank");
            }
            if (repo.existsByUsernameIgnoreCaseAndIdNot(username, userId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "username already exists");
            }
            existing.setUsername(username);
        }

        if (dto.email() != null) {
            String email = dto.email().trim();
            if (email.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email cannot be blank");
            }
            if (repo.existsByEmailIgnoreCaseAndIdNot(email, userId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "email already exists");
            }
            existing.setEmail(email);
        }

        if (dto.profileImage() != null) {
            existing.setProfileImage(avatarService.apply(existing, dto.profileImage()));
        }

        if (dto.bio() != null) {
            String bio = dto.bio().trim();
            existing.setBio(bio.isBlank() ? null : bio);
        }

        if (dto.newPassword() != null && !dto.newPassword().isBlank()) {
            if (isKeycloakLinked(existing)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password changes are disabled for Keycloak-linked accounts");
            }
            if (dto.currentPassword() == null || dto.currentPassword().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "currentPassword is required to change password");
            }
            if (!passwordMatches(dto.currentPassword(), existing.getPassword())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "currentPassword is invalid");
            }
            validateNewPassword(dto.newPassword());
            existing.setPassword(passwordEncoder.encode(dto.newPassword()));
        }

        existing.setUpdatedAt(Instant.now());
        return mapper.toDto(repo.save(existing));
    }

    private void validateNewPassword(String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password is required");
        }
        if (rawPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "password must be at least " + MIN_PASSWORD_LENGTH + " characters");
        }
        if (rawPassword.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password is too long");
        }
    }

    private boolean passwordMatches(String rawPassword, String storedPassword) {
        if (isBcryptHash(storedPassword)) {
            return passwordEncoder.matches(rawPassword, storedPassword);
        }
        return Objects.equals(rawPassword, storedPassword);
    }

    private boolean isBcryptHash(String value) {
        return value != null
                && (value.startsWith("$2a$") || value.startsWith("$2b$") || value.startsWith("$2y$"));
    }

    private boolean isKeycloakLinked(User user) {
        return user.getAuthIssuer() != null && !user.getAuthIssuer().isBlank()
                && user.getAuthSubject() != null && !user.getAuthSubject().isBlank();
    }
}
