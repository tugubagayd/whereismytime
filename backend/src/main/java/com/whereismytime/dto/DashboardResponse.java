package com.whereismytime.dto;

import java.time.LocalDate;
import java.util.List;

public record DashboardResponse(
        LocalDate date,
        String timezone,
        long totalTrackedSeconds,
        long productiveSeconds,
        int dailyGoalMinutes,
        double goalCompletionPercent,
        long activityCount,
        CategoryShare topCategory,
        List<CategoryShare> categoryBreakdown,
        List<DayTotal> last7Days,
        WeekSummary week,
        ActivityResponse runningTimer,
        PlanToday plan,
        long focusSeconds) {

    /** Planned vs actual for the dashboard day. */
    public record PlanToday(long plannedSeconds, long dueSeconds, int tasksTotal, int tasksCompleted,
                            java.util.List<PlanVsActualResponse.CategoryComparison> categories) {
    }

    public record DayTotal(LocalDate date, long seconds, long productiveSeconds) {
    }

    public record WeekSummary(LocalDate weekStart, LocalDate weekEnd, long totalSeconds,
                              long previousWeekTotalSeconds, long previousWeekToDateSeconds,
                              long dailyAverageSeconds, int activeDays, int daysElapsed) {
    }
}
