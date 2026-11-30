package com.whereismytime.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank @Size(max = 100) String displayName,
        @NotBlank @Size(max = 64) String timezone,
        @NotNull @Min(0) @Max(1440) Integer dailyGoalMinutes) {
}
