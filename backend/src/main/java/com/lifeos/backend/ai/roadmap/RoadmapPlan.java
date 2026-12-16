package com.lifeos.backend.ai.roadmap;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record RoadmapPlan(@Valid GoalPlan goal, @Min(1) @Max(168) Integer availableHoursPerWeek,
                          @NotEmpty @Size(max = 12) List<@Valid MilestonePlan> milestones) {
    public record GoalPlan(@NotBlank @Size(max = 200) String title, @Size(max = 5000) String description, LocalDate targetDate) { }
    public record MilestonePlan(@NotBlank @Size(max = 200) String title, @Size(max = 5000) String description,
                                LocalDate dueDate, @NotEmpty @Size(max = 20) List<@Valid TaskPlan> tasks) { }
    public record TaskPlan(@NotBlank @Size(max = 200) String title, @Size(max = 5000) String description,
                           String priority, Instant dueAt, Integer estimatedMinutes,
                           @Size(max = 10) List<@NotBlank @Size(max = 200) String> dependsOn) {
        public TaskPlan { dependsOn = dependsOn == null ? List.of() : new java.util.ArrayList<>(dependsOn); }
    }
}
