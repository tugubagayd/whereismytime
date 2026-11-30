package com.whereismytime.dto;

import com.whereismytime.entity.Priority;
import com.whereismytime.entity.TaskStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * A planned task. {@code linkedActualSeconds} is the recorded time of activities explicitly linked to it.
 */
public record TaskResponse(Long id,
                           LocalDate date,
                           String title,
                           String description,
                           CategoryResponse category,
                           LocalTime plannedStart,
                           LocalTime plannedEnd,
                           int plannedMinutes,
                           Priority priority,
                           TaskStatus status,
                           int postponedCount,
                           Instant completedAt,
                           long linkedActualSeconds) {
}
