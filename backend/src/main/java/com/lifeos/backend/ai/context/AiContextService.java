package com.lifeos.backend.ai.context;

import com.lifeos.backend.ai.context.AiContextResponse.CalendarContext;
import com.lifeos.backend.ai.context.AiContextResponse.GoalContext;
import com.lifeos.backend.ai.context.AiContextResponse.Profile;
import com.lifeos.backend.ai.context.AiContextResponse.ReminderContext;
import com.lifeos.backend.ai.context.AiContextResponse.TaskContext;
import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.calendar.CalendarEventRepository;
import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.goals.GoalRepository;
import com.lifeos.backend.goals.GoalService;
import com.lifeos.backend.goals.GoalStatus;
import com.lifeos.backend.goals.MilestoneRepository;
import com.lifeos.backend.notifications.ReminderRepository;
import com.lifeos.backend.notifications.ReminderStatus;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiContextService {
    private final AuthService authService;
    private final TaskRepository tasks;
    private final GoalRepository goals;
    private final GoalService goalService;
    private final MilestoneRepository milestones;
    private final CalendarEventRepository events;
    private final ReminderRepository reminders;

    public AiContextService(AuthService authService, TaskRepository tasks, GoalRepository goals, GoalService goalService,
                            MilestoneRepository milestones,
                            CalendarEventRepository events, ReminderRepository reminders) {
        this.authService = authService; this.tasks = tasks; this.goals = goals; this.goalService = goalService;
        this.milestones = milestones;
        this.events = events; this.reminders = reminders;
    }

    @Transactional(readOnly = true)
    public AiContextResponse get(Authentication auth) {
        User user = authService.currentUser(auth);
        Instant now = Instant.now();
        LocalDate today = LocalDate.now(java.time.ZoneId.of(user.getTimezone()));
        List<TaskContext> taskContext = tasks.findTop20ByUserIdAndStatusInOrderByDueAtAsc(user.getId(),
                        List.of(TaskStatus.PENDING, TaskStatus.IN_PROGRESS)).stream()
                .map(t -> new TaskContext(t.getId(), t.getTitle(), t.getDescription(), t.getPriority().name(), t.getStatus().name(), t.getDueAt(), t.getEstimatedMinutes())).toList();
        List<GoalContext> goalContext = goals.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream()
                .filter(g -> g.getStatus() == GoalStatus.NOT_STARTED || g.getStatus() == GoalStatus.IN_PROGRESS)
                .limit(10).map(g -> new GoalContext(g.getId(), g.getTitle(), g.getDescription(), g.getTargetDate(), g.getStatus().name(),
                        goalService.dashboardProgress(g), milestones.findAllByGoalIdOrderByDueDateAscCreatedAtAsc(g.getId()).stream()
                                .limit(12).map(m -> new AiContextResponse.MilestoneContext(m.getId(), m.getTitle(), m.getDueDate(), m.getStatus().name())).toList())).toList();
        List<CalendarContext> calendarContext = events.findTop10ByUserIdAndStatusAndStartAtGreaterThanEqualOrderByStartAtAsc(
                        user.getId(), EventStatus.SCHEDULED, now).stream()
                .map(e -> new CalendarContext(e.getId(), e.getTitle(), e.getEventType().name(), e.getStartAt(), e.getEndAt(), e.getLocation())).toList();
        List<ReminderContext> reminderContext = reminders.findTop5ByUserIdAndStatusAndScheduledAtGreaterThanEqualOrderByScheduledAtAsc(
                        user.getId(), ReminderStatus.PENDING, now).stream()
                .map(r -> new ReminderContext(r.getId(), r.getTask() != null ? r.getTask().getTitle()
                        : r.getEvent() != null ? r.getEvent().getTitle() : "Custom reminder", r.getScheduledAt(), r.getType().name())).toList();
        return new AiContextResponse(new Profile(user.getName(), user.getTimezone(), today), taskContext, goalContext, calendarContext, reminderContext);
    }
}
