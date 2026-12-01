package com.devtrack.service;

import com.devtrack.dto.project.ProjectRequest;
import com.devtrack.dto.project.ProjectResponse;
import com.devtrack.entity.Project;
import com.devtrack.entity.Role;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.User;
import com.devtrack.exception.BusinessException;
import com.devtrack.repository.CommentRepository;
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
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProjectServiceTest {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private ProjectAccessService projectAccess;

    @InjectMocks
    private ProjectService projectService;

    private User manager;
    private User developer;
    private UserPrincipal managerPrincipal;
    private UserPrincipal adminPrincipal;
    private Project project;

    @BeforeEach
    void setUp() {
        manager = new User("Marc", "Manager", "manager@test.local", "hash", Role.PROJECT_MANAGER);
        ReflectionTestUtils.setField(manager, "id", 5L);
        developer = new User("Lina", "Dev", "lina@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(developer, "id", 2L);

        managerPrincipal = new UserPrincipal(5L, "manager@test.local", "hash", Role.PROJECT_MANAGER, true);
        adminPrincipal = new UserPrincipal(1L, "admin@test.local", "hash", Role.ADMIN, true);

        project = new Project("Portail", "Description", LocalDate.now(), LocalDate.now().plusDays(10), manager);
        ReflectionTestUtils.setField(project, "id", 1L);
        project.addMember(manager);
        project.addMember(developer);

        when(userRepository.findById(5L)).thenReturn(Optional.of(manager));
        when(userRepository.findById(1L)).thenReturn(Optional.of(manager));
        when(userRepository.findById(2L)).thenReturn(Optional.of(developer));
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(projectAccess.requireManageable(1L, managerPrincipal)).thenReturn(project);
    }

    @Test
    void projectManagerBecomesManagerOfCreatedProject() {
        ProjectRequest request = new ProjectRequest("Nouveau projet", "Description",
                LocalDate.now(), LocalDate.now().plusDays(20), null);

        ProjectResponse response = projectService.create(managerPrincipal, request);

        assertThat(response.manager().id()).isEqualTo(5L);
        assertThat(response.progressPercent()).isZero();
        assertThat(response.memberCount()).isEqualTo(1);
        verify(projectRepository).save(any(Project.class));
    }

    @Test
    void projectManagerCannotAssignAnotherManager() {
        ProjectRequest request = new ProjectRequest("Nouveau projet", "Description",
                LocalDate.now(), LocalDate.now().plusDays(20), 2L);

        assertThatThrownBy(() -> projectService.create(managerPrincipal, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("propres projets");
    }

    @Test
    void adminCannotChooseDeveloperAsManager() {
        ProjectRequest request = new ProjectRequest("Nouveau projet", "Description",
                LocalDate.now(), LocalDate.now().plusDays(20), 2L);

        assertThatThrownBy(() -> projectService.create(adminPrincipal, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("ADMIN ou PROJECT_MANAGER");
    }

    @Test
    void invalidDatesAreRejected() {
        ProjectRequest request = new ProjectRequest("Nouveau projet", "Description",
                LocalDate.now(), LocalDate.now().minusDays(1), null);

        assertThatThrownBy(() -> projectService.create(managerPrincipal, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("date limite");
    }

    @Test
    void removingMemberUnassignsTheirTasks() {
        Task task = new Task("Tache", "Description", TaskPriority.HIGH, LocalDate.now().plusDays(3), project);
        ReflectionTestUtils.setField(task, "id", 10L);
        task.setAssignee(developer);
        when(taskRepository.findByProjectIdAndAssigneeId(1L, 2L)).thenReturn(List.of(task));
        when(taskRepository.saveAll(any())).thenReturn(List.of(task));

        projectService.removeMember(1L, 2L, managerPrincipal);

        assertThat(task.getAssignee()).isNull();
        assertThat(project.hasMember(2L)).isFalse();
        verify(projectRepository).save(project);
    }

    @Test
    void projectManagerCannotBeRemovedFromMembers() {
        assertThatThrownBy(() -> projectService.removeMember(1L, 5L, managerPrincipal))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("chef de projet");
    }
}
