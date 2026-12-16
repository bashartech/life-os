package com.lifeos.backend.notifications.dto;

import com.lifeos.backend.notifications.NotificationType;
import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(UUID id, UUID reminderId, String title, String message,
                                   NotificationType type, Instant readAt, Instant createdAt) { }
