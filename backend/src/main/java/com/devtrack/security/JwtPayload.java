package com.devtrack.security;

import com.devtrack.entity.Role;

import java.time.Instant;

public record JwtPayload(Long userId, String email, Role role, Instant expiresAt) {
}
