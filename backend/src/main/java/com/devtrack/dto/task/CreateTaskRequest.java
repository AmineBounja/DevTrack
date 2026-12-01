package com.devtrack.dto.task;

import com.devtrack.entity.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateTaskRequest(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 5000) String description,
        @NotNull TaskPriority priority,
        LocalDate dueDate,
        Long assigneeId,
        @NotNull Long projectId
) {
}
