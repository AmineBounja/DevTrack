package com.devtrack.controller;

import com.devtrack.common.PageResponse;
import com.devtrack.dto.project.AddMemberRequest;
import com.devtrack.dto.project.MemberResponse;
import com.devtrack.dto.project.ProjectRequest;
import com.devtrack.dto.project.ProjectResponse;
import com.devtrack.security.UserPrincipal;
import com.devtrack.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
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
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public PageResponse<ProjectResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                              @RequestParam(required = false) String search,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return projectService.list(principal, search, page, size);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(@AuthenticationPrincipal UserPrincipal principal,
                                  @Valid @RequestBody ProjectRequest request) {
        return projectService.create(principal, request);
    }

    @GetMapping("/{id}")
    public ProjectResponse get(@PathVariable Long id,
                               @AuthenticationPrincipal UserPrincipal principal) {
        return projectService.get(id, principal);
    }

    @PutMapping("/{id}")
    public ProjectResponse update(@PathVariable Long id,
                                  @Valid @RequestBody ProjectRequest request,
                                  @AuthenticationPrincipal UserPrincipal principal) {
        return projectService.update(id, request, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
                       @AuthenticationPrincipal UserPrincipal principal) {
        projectService.delete(id, principal);
    }

    @GetMapping("/{id}/members")
    public List<MemberResponse> members(@PathVariable Long id,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return projectService.members(id, principal);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberResponse addMember(@PathVariable Long id,
                                    @Valid @RequestBody AddMemberRequest request,
                                    @AuthenticationPrincipal UserPrincipal principal) {
        return projectService.addMember(id, request.userId(), principal);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable Long id, @PathVariable Long userId,
                             @AuthenticationPrincipal UserPrincipal principal) {
        projectService.removeMember(id, userId, principal);
    }
}
