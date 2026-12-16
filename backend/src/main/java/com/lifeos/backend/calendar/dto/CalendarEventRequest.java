package com.lifeos.backend.calendar.dto;

import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.calendar.EventType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record CalendarEventRequest(@NotBlank @Size(max = 200) String title,
                                   @Size(max = 5000) String description,
                                   @NotNull Instant startAt,
                                   @NotNull Instant endAt,
                                   @NotNull EventType eventType,
                                   @Size(max = 255) String location,
                                   EventStatus status) { }
