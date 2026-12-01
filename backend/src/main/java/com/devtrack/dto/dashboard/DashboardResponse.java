package com.devtrack.dto.dashboard;

import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;

import java.util.List;
import java.util.Map;

public record DashboardResponse(
        long totalProjects,
        long activeProjects,
        long totalTasks,
        long doneTasks,
        long inProgressTasks,
        long overdueTasks,
        Map<TaskStatus, Long> tasksByStatus,
        Map<TaskPriority, Long> tasksByPriority,
        List<ActivityResponse> recentActivities
) {
}
