package com.devtrack.dto.task;

import com.devtrack.entity.TaskPriority;
import jakarta.validation.constraints.NotNull;

public record PriorityUpdateRequest(@NotNull TaskPriority priority) {
}
