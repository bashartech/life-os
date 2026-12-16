package com.lifeos.backend.calendar.dto;

import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.calendar.EventType;
import java.time.Instant;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record CalendarEventResponse(UUID id, String title, String description, Instant startAt, Instant endAt,
                                    EventType eventType, String location, EventStatus status,
                                    Instant createdAt, Instant updatedAt, UUID recurrenceRootId,
                                    Instant recurrenceOccurrenceAt) { }
