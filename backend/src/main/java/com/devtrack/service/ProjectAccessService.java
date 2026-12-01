package com.devtrack.service;

import com.devtrack.entity.Project;
import com.devtrack.exception.NotFoundException;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProjectAccessService {

    private final ProjectRepository projectRepository;

    public ProjectAccessService(ProjectRepository projectRepository) {
        this.projectRepository = projectRepository;
    }

    public Project requireReadable(Long projectId, UserPrincipal principal) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new NotFoundException("Projet introuvable : " + projectId));
        if (canRead(project, principal)) {
            return project;
        }
        throw new AccessDeniedException("Accès au projet refusé.");
    }

    public Project requireManageable(Long projectId, UserPrincipal principal) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new NotFoundException("Projet introuvable : " + projectId));
        if (canManage(project, principal)) {
            return project;
        }
        throw new AccessDeniedException("Seul le chef de projet ou un administrateur peut effectuer cette action.");
    }

    public boolean canRead(Project project, UserPrincipal principal) {
        return principal.isAdmin()
                || project.getProjectManager().getId().equals(principal.getId())
                || project.hasMember(principal.getId());
    }

    public boolean canManage(Project project, UserPrincipal principal) {
        return principal.isAdmin()
                || project.getProjectManager().getId().equals(principal.getId());
    }
}
