package com.lifeos.backend.dashboard;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.calendar.CalendarEvent;
import com.lifeos.backend.calendar.CalendarEventRepository;
import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.calendar.EventType;
import com.lifeos.backend.dashboard.DashboardResponse.*;
import com.lifeos.backend.goals.Goal;
import com.lifeos.backend.goals.GoalRepository;
import com.lifeos.backend.goals.GoalService;
import com.lifeos.backend.goals.GoalStatus;
import com.lifeos.backend.notifications.ReminderService;
import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {
    private static final List<TaskStatus> OPEN_STATUSES = List.of(TaskStatus.PENDING, TaskStatus.IN_PROGRESS);
    private final TaskRepository taskRepository;
    private final AuthService authService;
    private final GoalRepository goalRepository;
    private final GoalService goalService;
    private final CalendarEventRepository calendarEventRepository;
    private final ReminderService reminderService;

    public DashboardService(TaskRepository taskRepository, AuthService authService, GoalRepository goalRepository,
                            GoalService goalService, CalendarEventRepository calendarEventRepository, ReminderService reminderService) {
        this.taskRepository = taskRepository;
        this.authService = authService;
        this.goalRepository = goalRepository;
        this.goalService = goalService;
        this.calendarEventRepository = calendarEventRepository;
        this.reminderService = reminderService;
    }

    @Transactional
    public DashboardResponse getDashboard(Authentication authentication) {
        User user = authService.currentUser(authentication);
        ZoneId zone = ZoneId.of(user.getTimezone());
        LocalDate today = LocalDate.now(zone);
        Instant todayStart = today.atStartOfDay(zone).toInstant();
        Instant tomorrowStart = today.plusDays(1).atStartOfDay(zone).toInstant();
        Instant now = Instant.now();

        List<Task> todayTasks = taskRepository.findAllByUserIdAndDueAtGreaterThanEqualAndDueAtLessThanOrderByDueAtAsc(
                user.getId(), todayStart, tomorrowStart);
        List<TaskSummary> dueToday = todayTasks.stream().map(this::toTaskSummary).toList();
        List<RecentActivity> recentActivities = taskRepository.findTop5ByUserIdOrderByUpdatedAtDesc(user.getId())
                .stream().map(task -> new RecentActivity(task.getId(), task.getTitle(), task.getStatus(), task.getUpdatedAt())).toList();
        List<Goal> activeGoals = goalService.dashboardActiveGoals(user.getId());
        List<ActiveGoal> goalSummaries = activeGoals.stream()
                .map(goal -> new ActiveGoal(goal.getId(), goal.getTitle(), goal.getTargetDate(), goalService.dashboardProgress(goal))).toList();
        long completedGoals = goalRepository.countByUserIdAndStatus(user.getId(), GoalStatus.COMPLETED);
        double averageProgress = goalSummaries.isEmpty() ? 0 : goalSummaries.stream().mapToInt(ActiveGoal::progressPercent).average().orElse(0);
        List<UpcomingAppointment> appointments = calendarEventRepository
                .findTop5ByUserIdAndEventTypeAndStatusAndStartAtGreaterThanEqualOrderByStartAtAsc(
                        user.getId(), EventType.APPOINTMENT, EventStatus.SCHEDULED, now)
                .stream().map(this::toAppointment).toList();

        return new DashboardResponse(
                taskRepository.countByUserId(user.getId()),
                taskRepository.countByUserIdAndStatusIn(user.getId(), List.of(TaskStatus.COMPLETED)),
                taskRepository.countByUserIdAndStatusIn(user.getId(), OPEN_STATUSES),
                taskRepository.countByUserIdAndDueAtBeforeAndStatusIn(user.getId(), now, OPEN_STATUSES),
                dueToday.size(), dueToday,
                appointments, goalSummaries, new GoalProgressSummary(goalSummaries.size(), completedGoals, averageProgress), recentActivities, reminderService.upcomingForDashboard(user.getId()));
    }

    private TaskSummary toTaskSummary(Task task) {
        return new TaskSummary(task.getId(), task.getTitle(), task.getStatus(), task.getPriority(), task.getDueAt(),
                task.getCategory() == null ? null : task.getCategory().getName());
    }

    private UpcomingAppointment toAppointment(CalendarEvent event) {
        return new UpcomingAppointment(event.getId(), event.getTitle(), event.getStartAt(), event.getLocation());
    }
}
