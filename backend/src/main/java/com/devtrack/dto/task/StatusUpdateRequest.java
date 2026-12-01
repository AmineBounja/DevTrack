package com.devtrack.dto.task;

import com.devtrack.entity.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record StatusUpdateRequest(@NotNull TaskStatus status) {
}
