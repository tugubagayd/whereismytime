package com.whereismytime.dto;

import com.whereismytime.entity.FocusSessionType;

import java.time.LocalDate;
import java.util.List;

public record FocusStatsResponse(
        LocalDate date,
        long todayFocusSeconds,
        long yesterdayFocusSeconds,
        int completedToday,
        int interruptedToday,
        long averageSessionSeconds,
        int averageSampleSize,
        long dailyGoalSeconds,
        LocalDate weekStart,
        LocalDate weekEnd,
        List<DayFocus> week,
        long weekTotalSeconds,
        long weeklyTargetSeconds,
        int currentStreakDays,
        int bestStreakDays,
        Cycle cycle,
        FocusSettings settings) {

    public record DayFocus(LocalDate date, long focusSeconds, int completedSessions) {
    }

    /**
     * Pomodoro position today: {@code completedInSet} of {@code cyclesPerSet} focus sessions finished in the
     * current set; {@code breakDue} is the break to take now (long after a completed set).
     */
    public record Cycle(int completedFocusToday, int cyclesPerSet, int completedInSet, int setsCompletedToday,
                        FocusSessionType breakDue) {
    }
}
