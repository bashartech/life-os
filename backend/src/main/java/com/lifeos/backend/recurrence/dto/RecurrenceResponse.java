package com.lifeos.backend.recurrence.dto;

import com.lifeos.backend.recurrence.RecurrenceFrequency;
import com.lifeos.backend.recurrence.RecurrenceStatus;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record RecurrenceResponse(UUID id, UUID taskId, UUID eventId, RecurrenceFrequency frequency, int interval,
                                 List<DayOfWeek> daysOfWeek, LocalDate endDate, String timezone,
                                 RecurrenceStatus status, Instant createdAt, Instant updatedAt) { }
