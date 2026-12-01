package com.devtrack.service;

import com.devtrack.common.PageResponse;
import com.devtrack.dto.project.MemberResponse;
import com.devtrack.dto.project.ProjectRequest;
import com.devtrack.dto.project.ProjectResponse;
import com.devtrack.entity.Project;
import com.devtrack.entity.Role;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskStatus;
import com.devtrack.entity.User;
import com.devtrack.exception.BusinessException;
import com.devtrack.exception.NotFoundException;
import com.devtrack.mapper.ProjectMapper;
import com.devtrack.repository.CommentRepository;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@Transactional
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final TaskRepository taskRepository;
    private final CommentRepository commentRepository;
    private final ProjectAccessService projectAccess;

    public ProjectService(ProjectRepository projectRepository, UserRepository userRepository,
                          TaskRepository taskRepository, CommentRepository commentRepository,
                          ProjectAccessService projectAccess) {
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.taskRepository = taskRepository;
        this.commentRepository = commentRepository;
        this.projectAccess = projectAccess;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> list(UserPrincipal principal, String search, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), clampSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        String normalized = normalize(search);
        Page<Project> projects;
        if (principal.isAdmin()) {
            if (normalized == null) {
                projects = projectRepository.findAll(pageable);
            } else {
                String pattern = "%" + normalized + "%";
                Specification<Project> specification =
                        (root, query, cb) -> cb.like(cb.lower(root.get("name")), pattern);
                projects = projectRepository.findAll(specification, pageable);
            }
        } else {
            projects = normalized == null
                    ? projectRepository.findAccessibleByUserId(principal.getId(), pageable)
                    : projectRepository.searchAccessibleByUserId(principal.getId(),
                    "%" + normalized + "%", pageable);
        }
        Map<Long, long[]> stats = loadStats(projects.getContent().stream().map(Project::getId).toList());
        return PageResponse.from(projects, project -> {
            long[] counts = stats.getOrDefault(project.getId(), new long[]{0, 0});
            return ProjectMapper.toResponse(project, counts[0], counts[1]);
        });
    }

    public ProjectResponse create(UserPrincipal principal, ProjectRequest request) {
        if (!principal.isAdmin() && principal.getRole() != Role.PROJECT_MANAGER) {
            throw new AccessDeniedException("Seuls les chefs de projet et les administrateurs peuvent creer un projet.");
        }
        User manager;
        if (principal.isAdmin()) {
            manager = request.projectManagerId() != null
                    ? requireUser(request.projectManagerId())
                    : requireUser(principal.getId());
        } else {
            if (request.projectManagerId() != null && !request.projectManagerId().equals(principal.getId())) {
                throw new BusinessException("Un chef de projet ne peut creer que ses propres projets.");
            }
            manager = requireUser(principal.getId());
        }
        requireManagerRole(manager);
        validateDates(request.startDate(), request.dueDate());
        Project project = new Project(request.name().trim(), request.description().trim(),
                request.startDate(), request.dueDate(), manager);
        project.addMember(manager);
        projectRepository.save(project);
        return ProjectMapper.toResponse(project, 0, 0);
    }

    @Transactional(readOnly = true)
    public ProjectResponse get(Long projectId, UserPrincipal principal) {
        Project project = projectAccess.requireReadable(projectId, principal);
        return projectResponse(project);
    }

    public ProjectResponse update(Long projectId, ProjectRequest request, UserPrincipal principal) {
        Project project = projectAccess.requireManageable(projectId, principal);
        validateDates(request.startDate(), request.dueDate());
        project.setName(request.name().trim());
        project.setDescription(request.description().trim());
        project.setStartDate(request.startDate());
        project.setDueDate(request.dueDate());
        if (request.projectManagerId() != null
                && !request.projectManagerId().equals(project.getProjectManager().getId())) {
            if (!principal.isAdmin()) {
                throw new BusinessException("Seul un administrateur peut changer le chef de projet.");
            }
            User newManager = requireUser(request.projectManagerId());
            requireManagerRole(newManager);
            project.setProjectManager(newManager);
            project.addMember(newManager);
        }
        projectRepository.save(project);
        return projectResponse(project);
    }

    public void delete(Long projectId, UserPrincipal principal) {
        Project project = projectAccess.requireManageable(projectId, principal);
        commentRepository.deleteByProjectId(projectId);
        taskRepository.deleteByProjectId(projectId);
        projectRepository.delete(project);
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> members(Long projectId, UserPrincipal principal) {
        Project project = projectAccess.requireReadable(projectId, principal);
        Map<Long, long[]> stats = new HashMap<>();
        for (Object[] row : taskRepository.memberStats(projectId, TaskStatus.DONE, LocalDate.now())) {
            Long userId = (Long) row[0];
            stats.put(userId, new long[]{
                    ((Number) row[1]).longValue(),
                    row[2] == null ? 0 : ((Number) row[2]).longValue(),
                    row[3] == null ? 0 : ((Number) row[3]).longValue()});
        }
        return project.getMembers().stream()
                .sorted(Comparator.comparing(User::getFirstName).thenComparing(User::getLastName))
                .map(user -> {
                    long[] counts = stats.getOrDefault(user.getId(), new long[]{0, 0, 0});
                    return new MemberResponse(user.getId(), user.getFirstName(), user.getLastName(),
                            user.getEmail(), user.getRole(), counts[0], counts[1], counts[2]);
                })
                .toList();
    }

    public MemberResponse addMember(Long projectId, Long userId, UserPrincipal principal) {
        Project project = projectAccess.requireManageable(projectId, principal);
        User user = requireUser(userId);
        if (!user.isEnabled()) {
            throw new BusinessException("Ce compte est desactive et ne peut pas etre ajoute au projet.");
        }
        if (project.hasMember(userId)) {
            throw new BusinessException("Cet utilisateur est deja membre du projet.");
        }
        project.addMember(user);
        projectRepository.save(project);
        return memberResponse(project, user);
    }

    public void removeMember(Long projectId, Long userId, UserPrincipal principal) {
        Project project = projectAccess.requireManageable(projectId, principal);
        if (project.getProjectManager().getId().equals(userId)) {
            throw new BusinessException("Le chef de projet ne peut pas etre retire des membres.");
        }
        User user = project.getMembers().stream()
                .filter(member -> member.getId().equals(userId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Cet utilisateur n'est pas membre du projet."));
        project.removeMember(user);
        List<Task> assigned = taskRepository.findByProjectIdAndAssigneeId(projectId, userId);
        assigned.forEach(task -> task.setAssignee(null));
        taskRepository.saveAll(assigned);
        projectRepository.save(project);
    }

    private MemberResponse memberResponse(Project project, User user) {
        long total = taskRepository.countByProjectIdAndAssigneeId(project.getId(), user.getId());
        long done = taskRepository.countByProjectIdAndAssigneeIdAndStatus(
                project.getId(), user.getId(), TaskStatus.DONE);
        long overdue = taskRepository.countOverdueForMember(
                project.getId(), user.getId(), LocalDate.now(), TaskStatus.DONE);
        return new MemberResponse(user.getId(), user.getFirstName(), user.getLastName(),
                user.getEmail(), user.getRole(), total, done, overdue);
    }

    private ProjectResponse projectResponse(Project project) {
        long total = taskRepository.countByProjectId(project.getId());
        long done = taskRepository.countByProjectIdAndStatus(project.getId(), TaskStatus.DONE);
        return ProjectMapper.toResponse(project, total, done);
    }

    private Map<Long, long[]> loadStats(List<Long> projectIds) {
        Map<Long, long[]> stats = new HashMap<>();
        if (projectIds.isEmpty()) {
            return stats;
        }
        for (Object[] row : taskRepository.projectTaskStats(projectIds, TaskStatus.DONE)) {
            stats.put((Long) row[0], new long[]{
                    ((Number) row[1]).longValue(),
                    row[2] == null ? 0 : ((Number) row[2]).longValue()});
        }
        return stats;
    }

    private User requireUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Utilisateur introuvable : " + id));
    }

    private void requireManagerRole(User user) {
        if (user.getRole() != Role.ADMIN && user.getRole() != Role.PROJECT_MANAGER) {
            throw new BusinessException("Le chef de projet doit avoir le role ADMIN ou PROJECT_MANAGER.");
        }
    }

    private void validateDates(LocalDate startDate, LocalDate dueDate) {
        if (dueDate.isBefore(startDate)) {
            throw new BusinessException("La date limite doit etre posterieure ou egale a la date de debut.");
        }
    }

    private String normalize(String search) {
        return search == null || search.isBlank() ? null : search.trim().toLowerCase(Locale.ROOT);
    }

    private int clampSize(int size) {
        return Math.min(Math.max(size, 1), 100);
    }
}
