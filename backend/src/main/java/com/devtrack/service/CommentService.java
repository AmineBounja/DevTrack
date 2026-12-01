package com.devtrack.service;

import com.devtrack.dto.comment.CommentRequest;
import com.devtrack.dto.comment.CommentResponse;
import com.devtrack.entity.Comment;
import com.devtrack.entity.Task;
import com.devtrack.entity.User;
import com.devtrack.exception.NotFoundException;
import com.devtrack.mapper.CommentMapper;
import com.devtrack.repository.CommentRepository;
import com.devtrack.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class CommentService {

    private final CommentRepository commentRepository;
    private final TaskService taskService;
    private final ProjectAccessService projectAccess;
    private final UserService userService;

    public CommentService(CommentRepository commentRepository, TaskService taskService,
                          ProjectAccessService projectAccess, UserService userService) {
        this.commentRepository = commentRepository;
        this.taskService = taskService;
        this.projectAccess = projectAccess;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> list(Long taskId, UserPrincipal principal) {
        Task task = taskService.requireTask(taskId);
        projectAccess.requireReadable(task.getProject().getId(), principal);
        return commentRepository.findByTaskIdOrderByCreatedAtAsc(taskId).stream()
                .map(CommentMapper::toResponse)
                .toList();
    }

    public CommentResponse create(Long taskId, CommentRequest request, UserPrincipal principal) {
        Task task = taskService.requireTask(taskId);
        projectAccess.requireReadable(task.getProject().getId(), principal);
        User author = userService.requireUser(principal.getId());
        Comment comment = new Comment(request.content().trim(), author, task);
        commentRepository.saveAndFlush(comment);
        return CommentMapper.toResponse(comment);
    }

    public CommentResponse update(Long commentId, CommentRequest request, UserPrincipal principal) {
        Comment comment = requireComment(commentId);
        if (!comment.getAuthor().getId().equals(principal.getId()) && !principal.isAdmin()) {
            throw new AccessDeniedException("Seul l'auteur du commentaire peut le modifier.");
        }
        comment.setContent(request.content().trim());
        commentRepository.saveAndFlush(comment);
        return CommentMapper.toResponse(comment);
    }

    public void delete(Long commentId, UserPrincipal principal) {
        Comment comment = requireComment(commentId);
        if (!comment.getAuthor().getId().equals(principal.getId()) && !principal.isAdmin()) {
            throw new AccessDeniedException("Seul l'auteur du commentaire ou un administrateur peut le supprimer.");
        }
        commentRepository.delete(comment);
    }

    @Transactional(readOnly = true)
    public Comment requireComment(Long commentId) {
        return commentRepository.findById(commentId)
                .orElseThrow(() -> new NotFoundException("Commentaire introuvable : " + commentId));
    }
}
