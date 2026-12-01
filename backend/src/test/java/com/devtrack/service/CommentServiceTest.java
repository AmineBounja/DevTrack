package com.devtrack.service;

import com.devtrack.dto.comment.CommentRequest;
import com.devtrack.dto.comment.CommentResponse;
import com.devtrack.entity.Comment;
import com.devtrack.entity.Project;
import com.devtrack.entity.Role;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.User;
import com.devtrack.repository.CommentRepository;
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
class CommentServiceTest {

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private TaskService taskService;

    @Mock
    private ProjectAccessService projectAccess;

    @Mock
    private UserService userService;

    @InjectMocks
    private CommentService commentService;

    private User author;
    private User other;
    private Task task;
    private Comment comment;
    private UserPrincipal authorPrincipal;
    private UserPrincipal otherPrincipal;
    private UserPrincipal adminPrincipal;

    @BeforeEach
    void setUp() {
        author = new User("Lina", "Dev", "lina@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(author, "id", 2L);
        other = new User("Olga", "Other", "olga@test.local", "hash", Role.DEVELOPER);
        ReflectionTestUtils.setField(other, "id", 3L);
        User manager = new User("Marc", "Manager", "manager@test.local", "hash", Role.PROJECT_MANAGER);
        ReflectionTestUtils.setField(manager, "id", 5L);
        Project project = new Project("Portail", "Description", LocalDate.now(),
                LocalDate.now().plusDays(10), manager);
        ReflectionTestUtils.setField(project, "id", 1L);
        task = new Task("Tache", "Description", TaskPriority.HIGH, LocalDate.now().plusDays(3), project);
        ReflectionTestUtils.setField(task, "id", 10L);

        comment = new Comment("Ancien contenu", author, task);
        ReflectionTestUtils.setField(comment, "id", 7L);

        authorPrincipal = new UserPrincipal(2L, "lina@test.local", "hash", Role.DEVELOPER, true);
        otherPrincipal = new UserPrincipal(3L, "olga@test.local", "hash", Role.DEVELOPER, true);
        adminPrincipal = new UserPrincipal(1L, "admin@test.local", "hash", Role.ADMIN, true);

        when(taskService.requireTask(10L)).thenReturn(task);
        when(projectAccess.requireReadable(1L, authorPrincipal)).thenReturn(project);
        when(userService.requireUser(2L)).thenReturn(author);
        when(commentRepository.findById(7L)).thenReturn(Optional.of(comment));
        when(commentRepository.saveAndFlush(any(Comment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void projectMemberCanAddComment() {
        CommentResponse response = commentService.create(10L, new CommentRequest("Mon retour"),
                authorPrincipal);

        assertThat(response.content()).isEqualTo("Mon retour");
        assertThat(response.author().id()).isEqualTo(2L);
        assertThat(response.taskId()).isEqualTo(10L);
    }

    @Test
    void anotherDeveloperCannotEditComment() {
        assertThatThrownBy(() -> commentService.update(7L, new CommentRequest("Modifie"), otherPrincipal))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void authorCanEditOwnComment() {
        CommentResponse response = commentService.update(7L, new CommentRequest("Modifie"), authorPrincipal);

        assertThat(response.content()).isEqualTo("Modifie");
    }

    @Test
    void administratorCanDeleteAnyComment() {
        commentService.delete(7L, adminPrincipal);

        assertThat(comment.getContent()).isEqualTo("Ancien contenu");
    }

    @Test
    void unrelatedDeveloperCannotDeleteComment() {
        assertThatThrownBy(() -> commentService.delete(7L, otherPrincipal))
                .isInstanceOf(AccessDeniedException.class);
    }
}
