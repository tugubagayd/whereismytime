package com.whereismytime.dto;

import com.whereismytime.entity.FocusSessionType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Starts a focus or break session. {@code minutes} defaults to the user's interval setting for the type.
 */
public record FocusStartRequest(
        @NotNull FocusSessionType type,
        @Min(1) @Max(240) Integer minutes,
        @Size(max = 120) String title,
        Long categoryId,
        Long plannedTaskId) {
}
