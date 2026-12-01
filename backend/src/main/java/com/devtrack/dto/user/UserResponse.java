package com.devtrack.dto.user;

import com.devtrack.entity.Role;

import java.time.Instant;

public record UserResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        Role role,
        boolean enabled,
        Instant createdAt
) {
}
