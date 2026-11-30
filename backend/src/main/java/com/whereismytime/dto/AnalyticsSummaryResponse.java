package com.whereismytime.dto;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

public record AnalyticsSummaryResponse(
        LocalDate from,
        LocalDate to,
        Long categoryId,
        Totals totals,
        List<CategoryShare> categories,
        List<DailyPoint> daily,
        List<WeekdayPoint> weekdays,
        ProductiveDays productiveDays,
        List<PostponedTask> postponedTasks) {

    /**
     * @param daysInRange  calendar days in the range
     * @param daysElapsed  days of the range that are not in the future (used for averages)
     * @param activeDays   days with at least one record
     */
    public record Totals(long trackedSeconds, long productiveSeconds, long plannedSeconds, int daysInRange,
                         int daysElapsed, int activeDays, long averageDailySeconds) {
    }

    public record DailyPoint(LocalDate date, long trackedSeconds, long productiveSeconds, long plannedSeconds) {
    }

    /** Average per occurrence of the weekday within the elapsed range (empty days count as zero). */
    public record WeekdayPoint(DayOfWeek dayOfWeek, int occurrences, long averageSeconds,
                               long averageProductiveSeconds) {
    }

    public record ProductiveDays(int dailyGoalMinutes, int evaluatedDays, int goalMetDays, List<ProductiveDay> top) {
    }

    public record ProductiveDay(LocalDate date, long productiveSeconds, double goalPercent) {
    }

    public record PostponedTask(Long taskId, String title, String categoryName, String categoryColor,
                                int postponedCount, LocalDate currentDate, String status) {
    }
}
