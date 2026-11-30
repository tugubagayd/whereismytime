package com.whereismytime.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.time.LocalTime;

/** Moves a task to another day; times default to the current ones when omitted. */
public record RescheduleRequest(@NotNull LocalDate date, LocalTime plannedStart, LocalTime plannedEnd) {
}
