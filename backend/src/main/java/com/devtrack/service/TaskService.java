package com.devtrack.service;

import com.devtrack.common.PageResponse;
import com.devtrack.dto.task.CreateTaskRequest;
import com.devtrack.dto.task.TaskResponse;
import com.devtrack.dto.task.UpdateTaskRequest;
import com.devtrack.entity.Project;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;
import com.devtrack.entity.User;
import com.devtrack.exception.BusinessException;
import com.devtrack.exception.NotFoundException;
import com.devtrack.mapper.TaskMapper;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.UserPrincipal;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional
public class TaskService {

    private static final Set<String> SORTABLE_FIELDS =
            Set.of("createdAt", "updatedAt", "dueDate", "priority", "status", "title");

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccess;

    public TaskService(TaskRepository taskRepository, ProjectRepository projectRepository,
                       UserRepository userRepository, ProjectAccessService projectAccess) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.projectAccess = projectAccess;
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> list(UserPrincipal principal, Long projectId, TaskStatus status,
                                           TaskPriority priority, Long assigneeId, String search,
                                           int page, int size, String sort) {
        if (projectId != null) {
            projectAccess.requireReadable(projectId, principal);
        }
        Collection<Long> accessibleIds = null;
        if (!principal.isAdmin()) {
            accessibleIds = projectRepository.findAllAccessibleByUserId(principal.getId()).stream()
                    .map(Project::getId)
                    .toList();
            if (accessibleIds.isEmpty()) {
                return PageResponse.empty(Math.max(page, 0), clampSize(size));
            }
        }
        String normalizedSearch = search == null || search.isBlank()
                ? null
                : search.trim().toLowerCase(Locale.ROOT);
        Collection<Long> scope = accessibleIds;
        Specification<Task> specification = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (projectId != null) {
                predicates.add(cb.equal(root.get("project").get("id"), projectId));
            } else if (scope != null) {
                predicates.add(root.get("project").get("id").in(scope));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }
            if (assigneeId != null) {
                predicates.add(cb.equal(root.get("assignee").get("id"), assigneeId));
            }
            if (normalizedSearch != null) {
                predicates.add(cb.like(cb.lower(root.get("title")), "%" + normalizedSearch + "%"));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        Pageable pageable = PageRequest.of(Math.max(page, 0), clampSize(size), resolveSort(sort));
        Page<Task> tasks = taskRepository.findAll(specification, pageable);
        return PageResponse.from(tasks, TaskMapper::toResponse);
    }

    public TaskResponse create(CreateTaskRequest request, UserPrincipal principal) {
        Project project = projectAccess.requireManageable(request.projectId(), principal);
        User assignee = resolveAssignee(project, request.assigneeId());
        Task task = new Task(request.title().trim(), request.description().trim(),
                request.priority(), request.dueDate(), project);
        task.setAssignee(assignee);
        taskRepository.saveAndFlush(task);
        return TaskMapper.toResponse(task);
    }

    @Transactional(readOnly = true)
    public TaskResponse get(Long taskId, UserPrincipal principal) {
        Task task = requireTask(taskId);
        projectAccess.requireReadable(task.getProject().getId(), principal);
        return TaskMapper.toResponse(task);
    }

    public TaskResponse update(Long taskId, UpdateTaskRequest request, UserPrincipal principal) {
        Task task = requireTask(taskId);
        Project project = projectAccess.requireManageable(task.getProject().getId(), principal);
        task.setTitle(request.title().trim());
        task.setDescription(request.description().trim());
        task.setDueDate(request.dueDate());
        task.setAssignee(resolveAssignee(project, request.assigneeId()));
        taskRepository.saveAndFlush(task);
        return TaskMapper.toResponse(task);
    }

    public void delete(Long taskId, UserPrincipal principal) {
        Task task = requireTask(taskId);
        projectAccess.requireManageable(task.getProject().getId(), principal);
        taskRepository.delete(task);
    }

    public TaskResponse changeStatus(Long taskId, TaskStatus status, UserPrincipal principal) {
        Task task = requireTask(taskId);
        requireProcessingRights(task, principal);
        if (task.getStatus() != status) {
            task.setStatus(status);
            taskRepository.saveAndFlush(task);
        }
        return TaskMapper.toResponse(task);
    }

    public TaskResponse changePriority(Long taskId, TaskPriority priority, UserPrincipal principal) {
        Task task = requireTask(taskId);
        requireProcessingRights(task, principal);
        if (task.getPriority() != priority) {
            task.setPriority(priority);
            taskRepository.saveAndFlush(task);
        }
        return TaskMapper.toResponse(task);
    }

    private void requireProcessingRights(Task task, UserPrincipal principal) {
        Project project = task.getProject();
        boolean manager = projectAccess.canManage(project, principal);
        boolean assignee = task.getAssignee() != null
                && task.getAssignee().getId().equals(principal.getId());
        if (!manager && !assignee) {
            throw new AccessDeniedException(
                    "Seul le chef de projet ou le developpeur assigne peut modifier cette tache.");
        }
    }

    private User resolveAssignee(Project project, Long assigneeId) {
        if (assigneeId == null) {
            return null;
        }
        User user = userRepository.findById(assigneeId)
                .orElseThrow(() -> new NotFoundException("Utilisateur introuvable : " + assigneeId));
        if (!user.isEnabled()) {
            throw new BusinessException("Impossible d'assigner une tache a un compte desactive.");
        }
        boolean isMember = project.hasMember(assigneeId)
                || project.getProjectManager().getId().equals(assigneeId);
        if (!isMember) {
            throw new BusinessException("L'utilisateur assigne doit etre membre du projet.");
        }
        return user;
    }

    @Transactional(readOnly = true)
    public Task requireTask(Long taskId) {
        return taskRepository.findById(taskId)
                .orElseThrow(() -> new NotFoundException("Tache introuvable : " + taskId));
    }

    private Sort resolveSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        String[] parts = sort.split(",");
        String field = SORTABLE_FIELDS.contains(parts[0]) ? parts[0] : "createdAt";
        Sort.Direction direction = parts.length > 1 && "asc".equalsIgnoreCase(parts[1])
                ? Sort.Direction.ASC
                : Sort.Direction.DESC;
        return Sort.by(direction, field);
    }

    private int clampSize(int size) {
        return Math.min(Math.max(size, 1), 100);
    }
}
