package com.whereismytime.dto;

import java.time.LocalDate;
import java.util.List;

public record TrendResponse(Granularity granularity, Long categoryId, List<Period> periods, Comparison comparison) {

    public enum Granularity {
        WEEK,
        MONTH
    }

    /**
     * @param daysElapsed days of the period that are not in the future; averages divide by this value
     * @param plannedElapsedSeconds planned time on days that are not in the future
     * @param complete    false for the period that contains today
     */
    public record Period(LocalDate start, LocalDate end, long trackedSeconds, long productiveSeconds,
                         long plannedSeconds, long plannedElapsedSeconds, int tasksPlanned, int tasksCompleted, int daysElapsed,
                         long averageDailySeconds, boolean complete) {
    }

    /**
     * Current vs previous period, compared by <b>daily averages</b> so a period in progress is never
     * compared with a complete one by raw totals.
     */
    public record Comparison(long currentAverageDailySeconds, long previousAverageDailySeconds,
                             Double changePercent, long currentProductiveAverageSeconds,
                             long previousProductiveAverageSeconds) {
    }
}
