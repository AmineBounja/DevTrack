package com.devtrack.dto.comment;

import com.devtrack.dto.user.UserSummary;

import java.time.Instant;

public record CommentResponse(
        Long id,
        String content,
        UserSummary author,
        Long taskId,
        Instant createdAt
) {
}
