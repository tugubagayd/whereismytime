package com.whereismytime.dto;

import java.time.Instant;
import java.time.LocalDate;

public record ActivityResponse(Long id,
                               String name,
                               String description,
                               CategoryResponse category,
                               Instant startTime,
                               Instant endTime,
                               Long durationSeconds,
                               LocalDate activityDate,
                               boolean running,
                               Long plannedTaskId,
                               String plannedTaskTitle) {
}
