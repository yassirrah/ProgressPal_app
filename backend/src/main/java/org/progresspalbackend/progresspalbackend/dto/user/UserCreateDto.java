package org.progresspalbackend.progresspalbackend.dto.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Signup payload. Password rules live in UserService so signup and password changes share them. */
public record UserCreateDto(
        @NotBlank(message = "is required")
        @Size(max = 50, message = "must be at most 50 characters")
        String username,
        @NotBlank(message = "is required")
        @Email(message = "must be a valid email address")
        @Size(max = 100, message = "must be at most 100 characters")
        String email,
        String password,
        String profileImage,
        String bio) { }
