package org.progresspalbackend.progresspalbackend.dto.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/** Partial update: a null field is left unchanged. */
public record UserAccountUpdateDto(
        @Size(max = 50, message = "must be at most 50 characters")
        String username,
        @Email(message = "must be a valid email address")
        @Size(max = 100, message = "must be at most 100 characters")
        String email,
        String profileImage,
        String bio,
        String currentPassword,
        String newPassword
) {
}
