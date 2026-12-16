package com.lifeos.backend.notifications.dto;

import com.lifeos.backend.notifications.ReminderType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public record ReminderRequest(@NotNull ReminderType type, UUID taskId, UUID eventId, Instant scheduledAt,
                             @Min(0) @Max(525600) Integer leadMinutes) { }
