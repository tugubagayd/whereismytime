package com.whereismytime.dto;

import java.time.LocalDate;
import java.util.List;

public record DailyPlanResponse(LocalDate date,
                                String notes,
                                List<TaskResponse> tasks,
                                int plannedMinutes,
                                int taskCount,
                                int completedCount) {
}
