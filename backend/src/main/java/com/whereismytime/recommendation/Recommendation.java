package com.whereismytime.recommendation;

import java.util.List;

/**
 * A data-backed suggestion. Every recommendation names the numbers it was derived from ({@code evidence}),
 * so nothing is shown without support in the user's own records.
 *
 * @param key                   stable identifier (rule + subject) used to store the user's decision
 * @param benefitSecondsPerWeek arithmetic estimate of time freed per week if the suggestion is followed
 *                              (null when the benefit is not a time amount)
 */
public record Recommendation(String key,
                             String type,
                             Priority priority,
                             String tag,
                             String title,
                             String description,
                             String suggestion,
                             String expectedBenefit,
                             Long benefitSecondsPerWeek,
                             List<Evidence> evidence,
                             Action action) {

    public enum Priority {
        HIGH, MEDIUM, LOW
    }

    public record Evidence(String label, String value) {
    }

    /** Where the user can act on the recommendation inside the app. */
    public record Action(String label, String path) {
    }
}
