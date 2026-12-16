package com.lifeos.backend.notifications.dto;

import com.lifeos.backend.notifications.ReminderStatus;
import com.lifeos.backend.notifications.ReminderType;
import java.time.Instant;
import java.util.UUID;

public record ReminderResponse(UUID id, UUID taskId, String taskTitle, UUID eventId, String eventTitle,
                              ReminderType type, Instant scheduledAt, Integer leadMinutes,
                              ReminderStatus status, Instant sentAt, Instant createdAt) { }
