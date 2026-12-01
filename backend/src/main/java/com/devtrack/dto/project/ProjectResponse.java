package com.devtrack.dto.project;

import com.devtrack.dto.user.UserSummary;

import java.time.Instant;
import java.time.LocalDate;

public record ProjectResponse(
        Long id,
        String name,
        String description,
        LocalDate startDate,
        LocalDate dueDate,
        UserSummary manager,
        int memberCount,
        long taskCount,
        long doneTaskCount,
        int progressPercent,
        ProjectStatus status,
        Instant createdAt,
        Instant updatedAt
) {
}
