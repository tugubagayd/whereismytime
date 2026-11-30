package com.whereismytime.dto;

import com.whereismytime.recommendation.Recommendation;
import com.whereismytime.recommendation.RecommendationEngine.PeakZone;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record RecommendationOverview(
        LocalDate from,
        LocalDate to,
        int activityCount,
        int activeDays,
        boolean enoughData,
        int minActiveDays,
        Summary summary,
        List<Item> recommendations,
        Insights insights,
        List<HistoryItem> history) {

    /** @param planAdherencePercent completed ÷ past planned tasks in the window (null without tasks) */
    public record Summary(int active, int fresh, int accepted, int dismissed, long potentialSecondsPerWeek,
                          Double planAdherencePercent, int planAdherenceGoal, int tasksDecided) {
    }

    /** {@code status} is NEW (no decision yet) or ACCEPTED. */
    public record Item(Recommendation recommendation, String status) {
    }

    public record Insights(TopCategory topCategory, PeakZone peakZone, Friction friction) {
    }

    public record TopCategory(String name, String color, long seconds, double sharePercent) {
    }

    public record Friction(String title, int postponedCount) {
    }

    public record HistoryItem(String key, String title, String status, Instant updatedAt) {
    }
}
