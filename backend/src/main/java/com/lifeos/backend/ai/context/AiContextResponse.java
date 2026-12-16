package com.lifeos.backend.ai.context;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record AiContextResponse(Profile profile, List<TaskContext> tasks, List<GoalContext> goals,
                                List<CalendarContext> calendar, List<ReminderContext> reminders) {
    public record Profile(String name, String timezone, LocalDate today) { }
    public record TaskContext(UUID id, String title, String description, String priority, String status,
                              Instant dueAt, Integer estimatedMinutes) { }
    public record GoalContext(UUID id, String title, String description, LocalDate targetDate,
                              String status, int progressPercent, List<MilestoneContext> milestones) { }
    public record MilestoneContext(UUID id, String title, LocalDate dueDate, String status) { }
    public record CalendarContext(UUID id, String title, String type, Instant startAt, Instant endAt, String location) { }
    public record ReminderContext(UUID id, String title, Instant scheduledAt, String type) { }
}
