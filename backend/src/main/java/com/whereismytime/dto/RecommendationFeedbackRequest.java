package com.whereismytime.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** {@code status}: ACCEPTED (apply), DISMISSED (hide) or NEW (undo an earlier decision). */
public record RecommendationFeedbackRequest(
        @NotBlank @Size(max = 120) String key,
        @NotBlank @Pattern(regexp = "NEW|ACCEPTED|DISMISSED") String status) {
}
