package com.devtrack.controller;

import com.devtrack.common.PageResponse;
import com.devtrack.dto.comment.CommentRequest;
import com.devtrack.dto.comment.CommentResponse;
import com.devtrack.dto.task.CreateTaskRequest;
import com.devtrack.dto.task.PriorityUpdateRequest;
import com.devtrack.dto.task.StatusUpdateRequest;
import com.devtrack.dto.task.TaskResponse;
import com.devtrack.dto.task.UpdateTaskRequest;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;
import com.devtrack.security.UserPrincipal;
import com.devtrack.service.CommentService;
import com.devtrack.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;
    private final CommentService commentService;

    public TaskController(TaskService taskService, CommentService commentService) {
        this.taskService = taskService;
        this.commentService = commentService;
    }

    @GetMapping
    public PageResponse<TaskResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                           @RequestParam(required = false) Long projectId,
                                           @RequestParam(required = false) TaskStatus status,
                                           @RequestParam(required = false) TaskPriority priority,
                                           @RequestParam(required = false) Long assigneeId,
                                           @RequestParam(required = false) String search,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size,
                                           @RequestParam(defaultValue = "createdAt,desc") String sort) {
        return taskService.list(principal, projectId, status, priority, assigneeId, search, page, size, sort);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse create(@Valid @RequestBody CreateTaskRequest request,
                               @AuthenticationPrincipal UserPrincipal principal) {
        return taskService.create(request, principal);
    }

    @GetMapping("/{id}")
    public TaskResponse get(@PathVariable Long id,
                            @AuthenticationPrincipal UserPrincipal principal) {
        return taskService.get(id, principal);
    }

    @PutMapping("/{id}")
    public TaskResponse update(@PathVariable Long id,
                               @Valid @RequestBody UpdateTaskRequest request,
                               @AuthenticationPrincipal UserPrincipal principal) {
        return taskService.update(id, request, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
                       @AuthenticationPrincipal UserPrincipal principal) {
        taskService.delete(id, principal);
    }

    @PatchMapping("/{id}/status")
    public TaskResponse changeStatus(@PathVariable Long id,
                                     @Valid @RequestBody StatusUpdateRequest request,
                                     @AuthenticationPrincipal UserPrincipal principal) {
        return taskService.changeStatus(id, request.status(), principal);
    }

    @PatchMapping("/{id}/priority")
    public TaskResponse changePriority(@PathVariable Long id,
                                       @Valid @RequestBody PriorityUpdateRequest request,
                                       @AuthenticationPrincipal UserPrincipal principal) {
        return taskService.changePriority(id, request.priority(), principal);
    }

    @GetMapping("/{id}/comments")
    public List<CommentResponse> comments(@PathVariable Long id,
                                          @AuthenticationPrincipal UserPrincipal principal) {
        return commentService.list(id, principal);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse addComment(@PathVariable Long id,
                                      @Valid @RequestBody CommentRequest request,
                                      @AuthenticationPrincipal UserPrincipal principal) {
        return commentService.create(id, request, principal);
    }
}
