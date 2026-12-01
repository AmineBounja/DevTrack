package com.devtrack.dto.task;

import com.devtrack.dto.user.UserSummary;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;

import java.time.Instant;
import java.time.LocalDate;

public record TaskResponse(
        Long id,
        String title,
        String description,
        TaskPriority priority,
        TaskStatus status,
        LocalDate dueDate,
        Long projectId,
        String projectName,
        UserSummary assignee,
        Instant createdAt,
        Instant updatedAt
) {
}
