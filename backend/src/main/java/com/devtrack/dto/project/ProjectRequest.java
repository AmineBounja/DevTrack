package com.devtrack.dto.project;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProjectRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Size(max = 5000) String description,
        @NotNull LocalDate startDate,
        @NotNull LocalDate dueDate,
        Long projectManagerId
) {
}
