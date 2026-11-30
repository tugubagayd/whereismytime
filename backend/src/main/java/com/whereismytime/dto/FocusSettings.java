package com.whereismytime.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Pomodoro intervals and the daily focus goal (request and response). */
public record FocusSettings(
        @NotNull @Min(5) @Max(180) Integer focusMinutes,
        @NotNull @Min(1) @Max(60) Integer shortBreakMinutes,
        @NotNull @Min(1) @Max(90) Integer longBreakMinutes,
        @NotNull @Min(1) @Max(12) Integer cycles,
        @NotNull @Min(0) @Max(1440) Integer dailyFocusGoalMinutes) {
}
