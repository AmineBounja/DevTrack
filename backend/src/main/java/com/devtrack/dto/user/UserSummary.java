package com.devtrack.dto.user;

import com.devtrack.entity.Role;

public record UserSummary(
        Long id,
        String firstName,
        String lastName,
        String email,
        Role role
) {
}
