package com.devtrack.dto.auth;

import com.devtrack.dto.user.UserResponse;

public record AuthResponse(
        String token,
        String tokenType,
        long expiresIn,
        UserResponse user
) {
}
