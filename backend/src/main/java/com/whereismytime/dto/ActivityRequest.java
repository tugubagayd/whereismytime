package com.whereismytime.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/**
 * Manual activity entry / update. {@code endTime} may only be null when updating the running timer.
 * {@code plannedTaskId} optionally links the record to a planned task of the same user.
 */
public record ActivityRequest(
        @NotBlank @Size(max = 120) String name,
        @NotNull Long categoryId,
        @Size(max = 1000) String description,
        @NotNull Instant startTime,
        Instant endTime,
        Long plannedTaskId) {
}
