package com.lifeos.backend.goals.dto;

import com.lifeos.backend.goals.MilestoneStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record MilestoneRequest(@NotBlank @Size(max = 200) String title,
                               @Size(max = 5000) String description,
                               LocalDate dueDate,
                               MilestoneStatus status) { }
