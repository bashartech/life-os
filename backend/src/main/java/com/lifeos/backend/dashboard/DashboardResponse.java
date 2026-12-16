package com.lifeos.backend.dashboard;

import com.lifeos.backend.tasks.TaskPriority;
import com.lifeos.backend.tasks.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record DashboardResponse(
        long taskTotals,
        long completedTasks,
        long pendingTasks,
        long overdueTasks,
        long dueTodayCount,
        List<TaskSummary> dueToday,
        List<UpcomingAppointment> upcomingAppointments,
        List<ActiveGoal> activeGoals,
        GoalProgressSummary goalProgressSummary,
        List<RecentActivity> recentActivities,
        List<UpcomingReminder> upcomingReminders) {

    public record TaskSummary(UUID id, String title, TaskStatus status, TaskPriority priority,
                              Instant dueAt, String categoryName) { }
    public record UpcomingAppointment(UUID id, String title, Instant startAt, String location) { }
    public record ActiveGoal(UUID id, String title, LocalDate targetDate, int progressPercent) { }
    public record GoalProgressSummary(long activeGoals, long completedGoals, double averageProgressPercent) { }
    public record RecentActivity(UUID taskId, String title, TaskStatus status, Instant updatedAt) { }
    public record UpcomingReminder(UUID id, String title, Instant scheduledAt) { }
}
