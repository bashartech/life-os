package com.lifeos.backend.calendar.dto;

import com.lifeos.backend.calendar.EventStatus;
import jakarta.validation.constraints.NotNull;

public record EventStatusRequest(@NotNull EventStatus status) { }
