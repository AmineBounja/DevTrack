package com.devtrack.mapper;

import com.devtrack.dto.project.ProjectResponse;
import com.devtrack.dto.project.ProjectStatus;
import com.devtrack.entity.Project;

import java.time.LocalDate;

public final class ProjectMapper {

    private ProjectMapper() {
    }

    public static ProjectResponse toResponse(Project project, long taskCount, long doneTaskCount) {
        int progress = taskCount == 0 ? 0 : (int) Math.round(doneTaskCount * 100.0 / taskCount);
        ProjectStatus status;
        if (taskCount > 0 && doneTaskCount == taskCount) {
            status = ProjectStatus.COMPLETED;
        } else if (project.getDueDate().isBefore(LocalDate.now())) {
            status = ProjectStatus.OVERDUE;
        } else {
            status = ProjectStatus.ACTIVE;
        }
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getStartDate(),
                project.getDueDate(),
                UserMapper.toSummary(project.getProjectManager()),
                project.getMembers().size(),
                taskCount,
                doneTaskCount,
                progress,
                status,
                project.getCreatedAt(),
                project.getUpdatedAt());
    }
}
