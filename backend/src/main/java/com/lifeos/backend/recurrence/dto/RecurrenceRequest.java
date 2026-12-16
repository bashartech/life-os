package com.lifeos.backend.recurrence.dto;

import com.lifeos.backend.recurrence.RecurrenceFrequency;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

public record RecurrenceRequest(@NotNull RecurrenceFrequency frequency,
                                @Min(1) @Max(365) int interval,
                                @Size(max = 7) List<DayOfWeek> daysOfWeek,
                                LocalDate endDate,
                                @NotNull @Size(max = 80) String timezone) { }
