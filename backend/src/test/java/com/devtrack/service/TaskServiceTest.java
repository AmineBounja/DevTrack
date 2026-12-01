package com.devtrack.service;

import com.devtrack.dto.task.CreateTaskRequest;
import com.devtrack.dto.task.TaskResponse;
import com.devtrack.entity.Project;
import com.devtrack.entity.Role;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;
import com.devtrack.entity.User;
import com.devtrack.exception.BusinessException;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TaskServiceTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ProjectAccessService projectAccess;

    @InjectMocks
    private TaskService taskService;

    private User manager;
    private User developer;
    private User outsider;
    private Project project;
    private Task task;
    private UserPrincipal developerPrincipal;
    private UserPrincipal managerPrincipal;

    @BeforeEach
    void setUp() {
        manager = new User("Marc", "Manager", "manager@test.local", "hash", Role.PROJECT_MANAGER);
        ReflectionTestUtils.setField(manager, "id", 5L);
        developer = new User("Lina", "Dev", "lina@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(developer, "id", 2L);
        outsider = new User("Olga", "Other", "olga@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(outsider, "id", 3L);

        project = new Project("Portail", "Description", LocalDate.now(), LocalDate.now().plusDays(10), manager);
        ReflectionTestUtils.setField(project, "id", 1L);
        project.addMember(manager);
        project.addMember(developer);

        task = new Task("Maquettes", "Description", TaskPriority.HIGH, LocalDate.now().plusDays(3), project);
        ReflectionTestUtils.setField(task, "id", 10L);
        task.setAssignee(developer);

        developerPrincipal = new UserPrincipal(2L, "lina@test.local", "hash", Role.DEVELOPER, true);
        managerPrincipal = new UserPrincipal(5L, "manager@test.local", "hash", Role.PROJECT_MANAGER, true);

        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(taskRepository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(2L)).thenReturn(Optional.of(developer));
        when(projectAccess.requireManageable(1L, managerPrincipal)).thenReturn(project);
        when(projectAccess.canManage(project, managerPrincipal)).thenReturn(true);
    }

    @Test
    void assignedDeveloperCanChangeStatus() {
        when(projectAccess.canManage(project, developerPrincipal)).thenReturn(false);

        TaskResponse response = taskService.changeStatus(10L, TaskStatus.IN_PROGRESS, developerPrincipal);

        assertThat(response.status()).isEqualTo(TaskStatus.IN_PROGRESS);
        assertThat(task.getStatus()).isEqualTo(TaskStatus.IN_PROGRESS);
    }

    @Test
    void unrelatedDeveloperCannotChangeStatus() {
        UserPrincipal outsiderPrincipal = new UserPrincipal(3L, "olga@test.local", "hash", Role.DEVELOPER, true);
        when(projectAccess.canManage(project, outsiderPrincipal)).thenReturn(false);

        assertThatThrownBy(() -> taskService.changeStatus(10L, TaskStatus.DONE, outsiderPrincipal))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void projectManagerCanChangeStatusOfAnyTask() {
        TaskResponse response = taskService.changeStatus(10L, TaskStatus.IN_REVIEW, managerPrincipal);

        assertThat(response.status()).isEqualTo(TaskStatus.IN_REVIEW);
    }

    @Test
    void assignedDeveloperCanChangePriority() {
        when(projectAccess.canManage(project, developerPrincipal)).thenReturn(false);

        TaskResponse response = taskService.changePriority(10L, TaskPriority.CRITICAL, developerPrincipal);

        assertThat(response.priority()).isEqualTo(TaskPriority.CRITICAL);
    }

    @Test
    void createTaskRequiresMemberAssignee() {
        User outsider = new User("Olga", "Other", "olga@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(outsider, "id", 3L);
        when(userRepository.findById(3L)).thenReturn(Optional.of(outsider));

        CreateTaskRequest request = new CreateTaskRequest("Nouvelle tache", "Description",
                TaskPriority.MEDIUM, LocalDate.now().plusDays(4), 3L, 1L);

        assertThatThrownBy(() -> taskService.create(request, managerPrincipal))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("membre du projet");
    }

    @Test
    void createTaskAssignsMember() {
        CreateTaskRequest request = new CreateTaskRequest("Nouvelle tache", "Description",
                TaskPriority.MEDIUM, LocalDate.now().plusDays(4), 2L, 1L);

        TaskResponse response = taskService.create(request, managerPrincipal);

        assertThat(response.title()).isEqualTo("Nouvelle tache");
        assertThat(response.assignee().id()).isEqualTo(2L);
        assertThat(response.projectId()).isEqualTo(1L);
    }
}
