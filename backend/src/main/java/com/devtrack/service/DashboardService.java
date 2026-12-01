package com.devtrack.service;

import com.devtrack.dto.dashboard.ActivityResponse;
import com.devtrack.dto.dashboard.DashboardResponse;
import com.devtrack.entity.Comment;
import com.devtrack.entity.Project;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;
import com.devtrack.repository.CommentRepository;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final CommentRepository commentRepository;
    private final int activityLimit;

    public DashboardService(ProjectRepository projectRepository, TaskRepository taskRepository,
                            CommentRepository commentRepository,
                            @Value("${app.dashboard.activity-limit:10}") int activityLimit) {
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.commentRepository = commentRepository;
        this.activityLimit = activityLimit;
    }

    public DashboardResponse build(UserPrincipal principal) {
        List<Long> projectIds = principal.isAdmin()
                ? projectRepository.findAllIds()
                : projectRepository.findAllAccessibleByUserId(principal.getId()).stream()
                .map(Project::getId)
                .toList();
        if (projectIds.isEmpty()) {
            return new DashboardResponse(0, 0, 0, 0, 0, 0,
                    emptyStatusMap(), emptyPriorityMap(), List.of());
        }
        long totalProjects = projectIds.size();
        long completedProjects = completedProjects(projectIds);
        long totalTasks = taskRepository.countByProjectIds(projectIds);
        long doneTasks = taskRepository.countByProjectIdsAndStatus(projectIds, TaskStatus.DONE);
        long inProgressTasks = taskRepository.countByProjectIdsAndStatus(projectIds, TaskStatus.IN_PROGRESS);
        long overdueTasks = taskRepository.countOverdue(projectIds, LocalDate.now(), TaskStatus.DONE);

        Map<TaskStatus, Long> byStatus = emptyStatusMap();
        for (Object[] row : taskRepository.countGroupedByStatus(projectIds)) {
            byStatus.put((TaskStatus) row[0], ((Number) row[1]).longValue());
        }
        Map<TaskPriority, Long> byPriority = emptyPriorityMap();
        for (Object[] row : taskRepository.countGroupedByPriority(projectIds)) {
            byPriority.put((TaskPriority) row[0], ((Number) row[1]).longValue());
        }
        return new DashboardResponse(
                totalProjects,
                totalProjects - completedProjects,
                totalTasks,
                doneTasks,
                inProgressTasks,
                overdueTasks,
                byStatus,
                byPriority,
                recentActivities(projectIds));
    }

    private long completedProjects(List<Long> projectIds) {
        Map<Long, long[]> stats = new HashMap<>();
        for (Object[] row : taskRepository.projectTaskStats(projectIds, TaskStatus.DONE)) {
            stats.put((Long) row[0], new long[]{
                    ((Number) row[1]).longValue(),
                    row[2] == null ? 0 : ((Number) row[2]).longValue()});
        }
        return projectIds.stream()
                .map(stats::get)
                .filter(counts -> counts != null && counts[0] > 0 && counts[0] == counts[1])
                .count();
    }

    private List<ActivityResponse> recentActivities(List<Long> projectIds) {
        List<ActivityResponse> activities = new ArrayList<>();
        for (Task task : taskRepository.findTop10ByProjectIdInOrderByUpdatedAtDesc(projectIds)) {
            String actor = task.getAssignee() != null
                    ? task.getAssignee().fullName()
                    : task.getProject().getProjectManager().fullName();
            activities.add(new ActivityResponse(
                    "TASK",
                    "Tache « " + task.getTitle() + " » au statut " + task.getStatus().name(),
                    task.getId(),
                    task.getTitle(),
                    actor,
                    task.getUpdatedAt()));
        }
        for (Comment comment : commentRepository.findTop10ByTaskProjectIdInOrderByCreatedAtDesc(projectIds)) {
            activities.add(new ActivityResponse(
                    "COMMENT",
                    comment.getAuthor().fullName() + " a commente « " + comment.getTask().getTitle() + " »",
                    comment.getTask().getId(),
                    comment.getTask().getTitle(),
                    comment.getAuthor().fullName(),
                    comment.getCreatedAt()));
        }
        return activities.stream()
                .sorted(Comparator.comparing(ActivityResponse::occurredAt).reversed())
                .limit(Math.max(activityLimit, 1))
                .toList();
    }

    private Map<TaskStatus, Long> emptyStatusMap() {
        Map<TaskStatus, Long> map = new EnumMap<>(TaskStatus.class);
        for (TaskStatus status : TaskStatus.values()) {
            map.put(status, 0L);
        }
        return map;
    }

    private Map<TaskPriority, Long> emptyPriorityMap() {
        Map<TaskPriority, Long> map = new EnumMap<>(TaskPriority.class);
        for (TaskPriority priority : TaskPriority.values()) {
            map.put(priority, 0L);
        }
        return map;
    }
}
