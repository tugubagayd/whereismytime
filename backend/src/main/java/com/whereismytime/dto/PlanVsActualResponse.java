package com.whereismytime.dto;

import com.whereismytime.entity.Productivity;

import java.time.LocalDate;
import java.util.List;

public record PlanVsActualResponse(
        LocalDate from,
        LocalDate to,
        LocalDate today,
        Summary summary,
        List<CategoryComparison> categories,
        List<DayComparison> days,
        List<TaskOutcome> tasks,
        List<Insight> insights) {

    /**
     * @param plannedSeconds   all planned time in the range
     * @param dueSeconds       planned time that should already have happened (future/ongoing parts excluded)
     * @param actualSeconds    all tracked time in the range (planned or not)
     * @param planCoverPercent share of due planned time matched by actual time in the same categories
     */
    public record Summary(long plannedSeconds, long dueSeconds, long actualSeconds, Double planCoverPercent,
                          int tasksTotal, int tasksCompleted, int tasksPending, int tasksMissed, int tasksSkipped,
                          Double taskCompletionPercent, int overplannedDays) {
    }

    public enum ComparisonStatus {
        ON_TRACK, OVER_PLAN, UNDER_PLAN, NOT_STARTED, UNPLANNED, UPCOMING
    }

    public record CategoryComparison(Long categoryId, String name, String color, Productivity productivity,
                                     long plannedSeconds, long dueSeconds, long actualSeconds,
                                     long differenceSeconds, Double completionPercent, ComparisonStatus status) {
    }

    /** {@code overplanned}: a finished day on which more time was planned than was tracked in total. */
    public record DayComparison(LocalDate date, long plannedSeconds, long actualSeconds, int tasksPlanned,
                                int tasksCompleted, boolean overplanned) {
    }

    public enum Outcome {
        COMPLETED, PENDING, MISSED, SKIPPED
    }

    public record TaskOutcome(TaskResponse task, Outcome outcome, Double linkedCompletionPercent) {
    }
}
