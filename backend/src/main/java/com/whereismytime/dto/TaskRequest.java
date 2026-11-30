package com.whereismytime.dto;

import com.whereismytime.entity.Priority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalTime;

public record TaskRequest(
        @NotBlank @Size(max = 120) String title,
        @NotNull Long categoryId,
        @Size(max = 1000) String description,
        @NotNull LocalTime plannedStart,
        @NotNull LocalTime plannedEnd,
        @NotNull Priority priority) {
}
