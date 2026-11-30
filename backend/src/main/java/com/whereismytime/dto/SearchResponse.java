package com.whereismytime.dto;

import java.time.LocalDate;
import java.util.List;

/** Results of the global search box: a few matches per kind, newest first. */
public record SearchResponse(String query, List<ActivityHit> activities, List<TaskHit> tasks, List<CategoryHit> categories) {

    public record ActivityHit(Long id, String name, LocalDate date, String categoryName, String categoryColor) {
    }

    public record TaskHit(Long id, String title, LocalDate date, String categoryName, String categoryColor, String status) {
    }

    public record CategoryHit(Long id, String name, String color, boolean archived) {
    }
}
