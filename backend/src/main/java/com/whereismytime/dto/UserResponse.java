package com.whereismytime.dto;

import java.time.Instant;

public record UserResponse(Long id, String email, String displayName, String timezone,
                           int dailyGoalMinutes, Instant createdAt) {
}
