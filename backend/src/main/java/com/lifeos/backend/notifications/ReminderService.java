package com.lifeos.backend.notifications;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.calendar.CalendarEvent;
import com.lifeos.backend.calendar.CalendarEventRepository;
import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.notifications.dto.ReminderRequest;
import com.lifeos.backend.notifications.dto.ReminderResponse;
import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.recurrence.RecurrenceRule;
import com.lifeos.backend.recurrence.RecurrenceRuleRepository;
import com.lifeos.backend.recurrence.RecurrenceStatus;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReminderService {
    private final ReminderRepository reminders;
    private final NotificationRepository notifications;
    private final TaskRepository tasks;
    private final CalendarEventRepository events;
    private final AuthService authService;
    private final RecurrenceRuleRepository recurrenceRules;

    public ReminderService(ReminderRepository reminders, NotificationRepository notifications, TaskRepository tasks,
                           CalendarEventRepository events, AuthService authService, RecurrenceRuleRepository recurrenceRules) {
        this.reminders = reminders; this.notifications = notifications; this.tasks = tasks; this.events = events; this.authService = authService; this.recurrenceRules = recurrenceRules;
    }

    @Transactional(readOnly = true)
    public List<ReminderResponse> list(Authentication auth) {
        User user = authService.currentUser(auth);
        return java.util.stream.Stream.concat(
                reminders.findAllByUserIdAndStatusOrderByScheduledAtAsc(user.getId(), ReminderStatus.PENDING).stream(),
                reminders.findAllByUserIdAndStatusOrderByScheduledAtAsc(user.getId(), ReminderStatus.FAILED).stream())
                .map(this::response).toList();
    }

    @Transactional
    public ReminderResponse create(Authentication auth, ReminderRequest request) {
        User user = authService.currentUser(auth);
        Reminder reminder = new Reminder(); reminder.setUser(user);
        apply(reminder, request, user);
        reminder.setRecurringTemplate(isSeriesTemplate(reminder));
        Reminder saved = reminders.save(reminder);
        if (saved.getTask() != null && saved.getType() != ReminderType.CUSTOM) {
            recurrenceRules.findByTaskId(saved.getTask().getId()).filter(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).ifPresent(rule -> {
                for (Task occurrence : tasks.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), Instant.now())) {
                    Reminder copy = copyTemplate(saved, occurrence, null); copy.setScheduledAt(taskSchedule(occurrence, copy)); reminders.save(copy);
                }
            });
        } else if (saved.getEvent() != null && saved.getType() == ReminderType.APPOINTMENT) {
            recurrenceRules.findByEventId(saved.getEvent().getId()).filter(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).ifPresent(rule -> {
                for (CalendarEvent occurrence : events.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), Instant.now())) {
                    Reminder copy = copyTemplate(saved, null, occurrence); copy.setScheduledAt(eventSchedule(occurrence, copy)); reminders.save(copy);
                }
            });
        }
        return response(saved);
    }

    @Transactional
    public ReminderResponse update(Authentication auth, UUID id, ReminderRequest request) {
        User user = authService.currentUser(auth);
        Reminder reminder = owned(id, user);
        if (reminder.getStatus() == ReminderStatus.SENT || reminder.getStatus() == ReminderStatus.CANCELLED)
            throw new ApiException("INVALID_REMINDER_STATE", "Sent or cancelled reminders cannot be edited", 409);
        apply(reminder, request, user); reminder.setRecurringTemplate(isSeriesTemplate(reminder));
        reminder.setStatus(ReminderStatus.PENDING); reminder.setProcessingStartedAt(null);
        return response(reminders.save(reminder));
    }

    @Transactional
    public void delete(Authentication auth, UUID id) {
        Reminder reminder = owned(id, authService.currentUser(auth));
        boolean wasTemplate = reminder.isRecurringTemplate();
        if (reminder.getStatus() != ReminderStatus.SENT) {
            reminder.setRecurringTemplate(false); reminder.setStatus(ReminderStatus.CANCELLED);
        }
        if (wasTemplate) reminders.findAllBySourceReminderId(id).stream().filter(r -> r.getStatus() != ReminderStatus.SENT).forEach(r -> r.setStatus(ReminderStatus.CANCELLED));
    }

    @Transactional
    public void cancelTaskSeriesReminders(UUID taskId) {
        reminders.findAllByTaskIdAndRecurringTemplateTrue(taskId).forEach(r -> { r.setRecurringTemplate(false); if (r.getStatus() != ReminderStatus.SENT) r.setStatus(ReminderStatus.CANCELLED); });
    }

    @Transactional
    public void cancelEventSeriesReminders(UUID eventId) {
        reminders.findAllByEventIdAndRecurringTemplateTrue(eventId).forEach(r -> { r.setRecurringTemplate(false); if (r.getStatus() != ReminderStatus.SENT) r.setStatus(ReminderStatus.CANCELLED); });
    }

    @Transactional
    public void cancelTaskReminders(UUID taskId) {
        reminders.findAllByTaskIdAndStatus(taskId, ReminderStatus.PENDING).forEach(r -> r.setStatus(ReminderStatus.CANCELLED));
        reminders.findAllByTaskIdAndStatus(taskId, ReminderStatus.FAILED).forEach(r -> r.setStatus(ReminderStatus.CANCELLED));
    }

    @Transactional
    public void cancelEventReminders(UUID eventId) {
        reminders.findAllByEventIdAndStatus(eventId, ReminderStatus.PENDING).forEach(r -> r.setStatus(ReminderStatus.CANCELLED));
        reminders.findAllByEventIdAndStatus(eventId, ReminderStatus.FAILED).forEach(r -> r.setStatus(ReminderStatus.CANCELLED));
    }

    @Transactional
    public void taskChanged(Task task) {
        if (task.getStatus() == TaskStatus.COMPLETED || task.getStatus() == TaskStatus.CANCELLED || task.getDueAt() == null) {
            cancelTaskReminders(task.getId()); return;
        }
        for (Reminder reminder : reminders.findAllByTaskIdAndStatus(task.getId(), ReminderStatus.PENDING))
            if (reminder.getType() != ReminderType.CUSTOM) reminder.setScheduledAt(taskSchedule(task, reminder));
    }

    @Transactional
    public void eventChanged(CalendarEvent event) {
        if (event.getStatus() == EventStatus.CANCELLED) { cancelEventReminders(event.getId()); return; }
        for (Reminder reminder : reminders.findAllByEventIdAndStatus(event.getId(), ReminderStatus.PENDING))
            if (reminder.getType() != ReminderType.CUSTOM) reminder.setScheduledAt(eventSchedule(event, reminder));
    }

    @Transactional
    public void copyForOccurrence(Task root, Task occurrence) {
        for (Reminder template : reminders.findAllByTaskIdAndRecurringTemplateTrue(root.getId())) {
            if (template.getType() == ReminderType.TASK_DEADLINE || template.getType() == ReminderType.OVERDUE) {
                Reminder copy = copyTemplate(template, occurrence, null);
                copy.setScheduledAt(taskSchedule(occurrence, copy)); reminders.save(copy);
            }
        }
    }

    @Transactional
    public void copyForOccurrence(CalendarEvent root, CalendarEvent occurrence) {
        for (Reminder template : reminders.findAllByEventIdAndRecurringTemplateTrue(root.getId())) {
            if (template.getType() == ReminderType.APPOINTMENT) {
                Reminder copy = copyTemplate(template, null, occurrence);
                copy.setScheduledAt(eventSchedule(occurrence, copy)); reminders.save(copy);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<UUID> dueIds() {
        return reminders.findTop100ByStatusAndScheduledAtLessThanEqualOrderByScheduledAtAsc(ReminderStatus.PENDING, Instant.now())
                .stream().map(Reminder::getId).toList();
    }

    @Transactional(readOnly = true)
    public List<com.lifeos.backend.dashboard.DashboardResponse.UpcomingReminder> upcomingForDashboard(UUID userId) {
        return reminders.findTop5ByUserIdAndStatusAndScheduledAtGreaterThanEqualOrderByScheduledAtAsc(userId, ReminderStatus.PENDING, Instant.now())
                .stream().map(r -> new com.lifeos.backend.dashboard.DashboardResponse.UpcomingReminder(r.getId(), title(r), r.getScheduledAt())).toList();
    }

    @Transactional
    public void deliverOne(UUID id) {
        Reminder reminder = reminders.findByIdForUpdate(id).orElse(null);
        if (reminder == null || reminder.getStatus() != ReminderStatus.PENDING || reminder.getScheduledAt().isAfter(Instant.now())) return;
        reminder.setStatus(ReminderStatus.PROCESSING); reminder.setProcessingStartedAt(Instant.now());
        if (notifications.existsByReminderId(id)) { reminder.setStatus(ReminderStatus.SENT); reminder.setSentAt(Instant.now()); return; }
        if ((reminder.getTask() != null && (reminder.getTask().getStatus() == TaskStatus.COMPLETED || reminder.getTask().getStatus() == TaskStatus.CANCELLED))
                || (reminder.getEvent() != null && reminder.getEvent().getStatus() == EventStatus.CANCELLED)) {
            reminder.setStatus(ReminderStatus.CANCELLED); return;
        }
        Notification notification = new Notification(); notification.setUser(reminder.getUser()); notification.setReminder(reminder);
        notification.setType(NotificationType.valueOf(reminder.getType().name()));
        notification.setTitle(title(reminder)); notification.setMessage(message(reminder)); notifications.save(notification);
        reminder.setStatus(ReminderStatus.SENT); reminder.setSentAt(Instant.now());
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailed(UUID id) {
        reminders.findByIdForUpdate(id).filter(r -> r.getStatus() == ReminderStatus.PENDING || r.getStatus() == ReminderStatus.PROCESSING)
                .ifPresent(r -> r.setStatus(ReminderStatus.FAILED));
    }

    private void apply(Reminder reminder, ReminderRequest request, User user) {
        if (request.taskId() != null && request.eventId() != null) throw new ApiException("VALIDATION_ERROR", "Choose either a task or an event", 400);
        reminder.setTask(null); reminder.setEvent(null); reminder.setLeadMinutes(request.leadMinutes()); reminder.setType(request.type());
        switch (request.type()) {
            case TASK_DEADLINE, OVERDUE -> {
                if (request.taskId() == null || request.eventId() != null) throw new ApiException("VALIDATION_ERROR", "This reminder type requires a task", 400);
                Task task = tasks.findByIdAndUserId(request.taskId(), user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404));
                if (task.getDueAt() == null) throw new ApiException("VALIDATION_ERROR", "A task due date is required", 400);
                if (task.getStatus() == TaskStatus.COMPLETED || task.getStatus() == TaskStatus.CANCELLED) throw new ApiException("VALIDATION_ERROR", "Reopen the task before adding a reminder", 400);
                reminder.setTask(task); reminder.setScheduledAt(taskSchedule(task, reminder));
            }
            case APPOINTMENT -> {
                if (request.eventId() == null || request.taskId() != null) throw new ApiException("VALIDATION_ERROR", "Appointment reminders require an event", 400);
                CalendarEvent event = events.findByIdAndUserId(request.eventId(), user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Event not found", 404));
                if (event.getStatus() == EventStatus.CANCELLED) throw new ApiException("VALIDATION_ERROR", "Restore the event before adding a reminder", 400);
                reminder.setEvent(event); reminder.setScheduledAt(eventSchedule(event, reminder));
            }
            case CUSTOM -> {
                if (request.scheduledAt() == null) throw new ApiException("VALIDATION_ERROR", "A custom reminder time is required", 400);
                if (request.taskId() != null) {
                    Task task = tasks.findByIdAndUserId(request.taskId(), user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404));
                    if (task.getStatus() == TaskStatus.COMPLETED || task.getStatus() == TaskStatus.CANCELLED) throw new ApiException("VALIDATION_ERROR", "Reopen the task before adding a reminder", 400);
                    reminder.setTask(task);
                }
                if (request.eventId() != null) {
                    CalendarEvent event = events.findByIdAndUserId(request.eventId(), user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Event not found", 404));
                    if (event.getStatus() == EventStatus.CANCELLED) throw new ApiException("VALIDATION_ERROR", "Restore the event before adding a reminder", 400);
                    reminder.setEvent(event);
                }
                reminder.setScheduledAt(request.scheduledAt());
            }
        }
        reminder.setStatus(ReminderStatus.PENDING); reminder.setProcessingStartedAt(null); reminder.setSentAt(null);
    }

    private boolean isSeriesTemplate(Reminder reminder) {
        if (reminder.getTask() != null && reminder.getType() != ReminderType.CUSTOM)
            return recurrenceRules.findByTaskId(reminder.getTask().getId()).map(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).orElse(false);
        if (reminder.getEvent() != null && reminder.getType() == ReminderType.APPOINTMENT)
            return recurrenceRules.findByEventId(reminder.getEvent().getId()).map(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).orElse(false);
        return false;
    }

    private Instant taskSchedule(Task task, Reminder reminder) {
        int minutes = reminder.getLeadMinutes() == null ? 0 : reminder.getLeadMinutes();
        return reminder.getType() == ReminderType.OVERDUE ? task.getDueAt().plusSeconds(minutes * 60L) : task.getDueAt().minusSeconds(minutes * 60L);
    }
    private Instant eventSchedule(CalendarEvent event, Reminder reminder) { return event.getStartAt().minusSeconds((reminder.getLeadMinutes() == null ? 0 : reminder.getLeadMinutes()) * 60L); }
    private Reminder copyTemplate(Reminder template, Task task, CalendarEvent event) {
        Reminder copy = new Reminder(); copy.setUser(template.getUser()); copy.setTask(task); copy.setEvent(event); copy.setSourceReminder(template); copy.setType(template.getType()); copy.setLeadMinutes(template.getLeadMinutes()); return copy;
    }
    private String title(Reminder reminder) { return reminder.getTask() != null ? reminder.getTask().getTitle() : reminder.getEvent() != null ? reminder.getEvent().getTitle() : "Reminder"; }
    private String message(Reminder reminder) { return switch (reminder.getType()) {
        case TASK_DEADLINE -> "Task deadline reminder"; case APPOINTMENT -> "Upcoming appointment";
        case OVERDUE -> "Task is overdue"; case CUSTOM -> "Custom reminder";
    }; }
    private Reminder owned(UUID id, User user) { return reminders.findById(id).filter(r -> r.getUser().getId().equals(user.getId())).orElseThrow(() -> new ApiException("NOT_FOUND", "Reminder not found", 404)); }
    private ReminderResponse response(Reminder r) { return new ReminderResponse(r.getId(), r.getTask() == null ? null : r.getTask().getId(), r.getTask() == null ? null : r.getTask().getTitle(), r.getEvent() == null ? null : r.getEvent().getId(), r.getEvent() == null ? null : r.getEvent().getTitle(), r.getType(), r.getScheduledAt(), r.getLeadMinutes(), r.getStatus(), r.getSentAt(), r.getCreatedAt()); }
}
