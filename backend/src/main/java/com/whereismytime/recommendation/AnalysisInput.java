package com.whereismytime.recommendation;

import com.whereismytime.entity.Productivity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Plain-data snapshot of a user's recent history. The engine works only on this, which keeps it pure and
 * easy to test. Local date-times are in the user's timezone.
 */
public record AnalysisInput(LocalDate from,
                            LocalDate today,
                            Map<Long, CategoryInfo> categories,
                            List<ActivitySample> activities,
                            List<TaskSample> tasks) {

    public record CategoryInfo(Long id, String name, Productivity productivity) {
    }

    /** {@code plannedSeconds}: length of the linked planned task, or null for an unplanned activity. */
    public record ActivitySample(Long categoryId, LocalDate date, LocalDateTime start, LocalDateTime end,
                                 long seconds, Long plannedSeconds) {
    }

    public record TaskSample(Long id, String title, Long categoryId, LocalDate date, long plannedSeconds,
                             String status, int postponedCount) {
    }
}
