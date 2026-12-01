package com.devtrack.dto.project;

import com.devtrack.entity.Role;

public record MemberResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        Role role,
        long taskCount,
        long doneTaskCount,
        long overdueTaskCount
) {
}
