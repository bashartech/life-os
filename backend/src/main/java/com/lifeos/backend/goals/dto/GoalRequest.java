package com.lifeos.backend.goals.dto;

import com.lifeos.backend.goals.GoalStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record GoalRequest(@NotBlank @Size(max = 200) String title,
                          @Size(max = 5000) String description,
                          @Size(max = 100) String category,
                          LocalDate targetDate,
                          GoalStatus status) { }
