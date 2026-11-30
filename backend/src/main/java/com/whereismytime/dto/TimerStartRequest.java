package com.whereismytime.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TimerStartRequest(
        @NotBlank @Size(max = 120) String name,
        @NotNull Long categoryId,
        @Size(max = 1000) String description,
        Long plannedTaskId) {
}
