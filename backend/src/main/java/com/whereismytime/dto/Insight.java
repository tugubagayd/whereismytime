package com.whereismytime.dto;

/**
 * A human-readable statement derived from recorded data. {@code plannedSeconds}/{@code actualSeconds}
 * carry the evidence the message is based on, so every insight is traceable to numbers.
 */
public record Insight(String type, Tone tone, String message, Long categoryId,
                      Long plannedSeconds, Long actualSeconds) {

    public enum Tone {
        POSITIVE,
        NEUTRAL,
        ATTENTION
    }
}
