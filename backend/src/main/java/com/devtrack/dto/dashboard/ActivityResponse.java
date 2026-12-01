package com.devtrack.dto.dashboard;

import java.time.Instant;

public record ActivityResponse(
        String type,
        String message,
        Long taskId,
        String taskTitle,
        String actor,
        Instant occurredAt
) {
}
