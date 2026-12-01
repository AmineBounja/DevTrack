package com.devtrack.mapper;

import com.devtrack.dto.task.TaskResponse;
import com.devtrack.entity.Task;

public final class TaskMapper {

    private TaskMapper() {
    }

    public static TaskResponse toResponse(Task task) {
        return new TaskResponse(
                task.getId(),
                task.getTitle(),
                task.getDescription(),
                task.getPriority(),
                task.getStatus(),
                task.getDueDate(),
                task.getProject().getId(),
                task.getProject().getName(),
                UserMapper.toSummary(task.getAssignee()),
                task.getCreatedAt(),
                task.getUpdatedAt());
    }
}
