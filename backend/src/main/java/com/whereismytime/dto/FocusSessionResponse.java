package com.whereismytime.dto;

import com.whereismytime.entity.FocusSessionType;
import com.whereismytime.entity.FocusStatus;

import java.time.Instant;
import java.time.LocalDate;

/** {@code focusedSeconds}/{@code remainingSeconds} are live values for an active session. */
public record FocusSessionResponse(Long id,
                                   FocusSessionType type,
                                   String title,
                                   CategoryResponse category,
                                   Long plannedTaskId,
                                   String plannedTaskTitle,
                                   int plannedSeconds,
                                   Instant startedAt,
                                   Instant endedAt,
                                   Instant pausedAt,
                                   long pausedSeconds,
                                   long focusedSeconds,
                                   long remainingSeconds,
                                   FocusStatus status,
                                   LocalDate sessionDate) {
}
