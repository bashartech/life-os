package com.lifeos.backend.goals.dto;

import com.lifeos.backend.goals.GoalStatus;
import com.lifeos.backend.goals.MilestoneStatus;
import com.lifeos.backend.tasks.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record GoalResponse(UUID id, String title, String description, String category, LocalDate targetDate,
                           GoalStatus status, int progressPercent, List<MilestoneResponse> milestones,
                           List<LinkedTaskResponse> linkedTasks, Instant createdAt, Instant updatedAt) {
    public record MilestoneResponse(UUID id, String title, String description, LocalDate dueDate,
                                    MilestoneStatus status, Instant completedAt) { }
    public record LinkedTaskResponse(UUID id, String title, TaskStatus status) { }
}
