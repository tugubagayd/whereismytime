package com.whereismytime.dto;

import java.time.Instant;
import java.util.List;

public final class NotificationDtos {

    private NotificationDtos() {
    }

    public record NotificationResponse(Long id, String type, String title, String message, String link,
                                       boolean read, Instant createdAt) {
    }

    public record NotificationList(long unreadCount, List<NotificationResponse> items) {
    }
}
