package com.lifeos.backend.recurrence;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.calendar.CalendarEvent;
import com.lifeos.backend.calendar.CalendarEventRepository;
import com.lifeos.backend.calendar.EventStatus;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.recurrence.dto.RecurrenceRequest;
import com.lifeos.backend.recurrence.dto.RecurrenceResponse;
import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.notifications.ReminderService;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.users.User;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecurrenceService {
    private final RecurrenceRuleRepository ruleRepository;
    private final TaskRepository taskRepository;
    private final CalendarEventRepository eventRepository;
    private final AuthService authService;
    private final ReminderService reminderService;

    public RecurrenceService(RecurrenceRuleRepository ruleRepository, TaskRepository taskRepository,
                             CalendarEventRepository eventRepository, AuthService authService, ReminderService reminderService) {
        this.ruleRepository = ruleRepository;
        this.taskRepository = taskRepository;
        this.eventRepository = eventRepository;
        this.authService = authService;
        this.reminderService = reminderService;
    }

    @Transactional
    public RecurrenceResponse createTaskRule(Authentication auth, UUID taskId, RecurrenceRequest request) {
        User user = authService.currentUser(auth);
        Task task = taskRepository.findByIdAndUserIdForUpdate(taskId, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404));
        if (task.getRecurrenceRule() != null) throw new ApiException("VALIDATION_ERROR", "Choose the series task, not a generated occurrence", 400);
        if (task.getDueAt() == null) throw new ApiException("VALIDATION_ERROR", "A task needs a due date before it can repeat", 400);
        RecurrenceRule rule = ruleRepository.findByTaskId(taskId).orElse(null);
        if (rule != null && rule.getStatus() == RecurrenceStatus.ACTIVE) return response(rule);
        if (rule == null) { rule = new RecurrenceRule(); rule.setUser(user); rule.setTask(task); }
        apply(rule, request, task.getDueAt(), user.getTimezone());
        rule.setStatus(RecurrenceStatus.ACTIVE);
        rule = ruleRepository.save(rule);
        generate(rule, Instant.now(), horizon(task.getDueAt()));
        return response(rule);
    }

    @Transactional
    public RecurrenceResponse createEventRule(Authentication auth, UUID eventId, RecurrenceRequest request) {
        User user = authService.currentUser(auth);
        CalendarEvent event = eventRepository.findByIdAndUserIdForUpdate(eventId, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Calendar event not found", 404));
        if (event.getRecurrenceRule() != null) throw new ApiException("VALIDATION_ERROR", "Choose the series event, not a generated occurrence", 400);
        RecurrenceRule rule = ruleRepository.findByEventId(eventId).orElse(null);
        if (rule != null && rule.getStatus() == RecurrenceStatus.ACTIVE) return response(rule);
        if (rule == null) { rule = new RecurrenceRule(); rule.setUser(user); rule.setEvent(event); }
        apply(rule, request, event.getStartAt(), user.getTimezone());
        rule.setStatus(RecurrenceStatus.ACTIVE);
        rule = ruleRepository.save(rule);
        generate(rule, Instant.now(), horizon(event.getStartAt()));
        return response(rule);
    }

    @Transactional
    public RecurrenceResponse updateTaskRule(Authentication auth, UUID taskId, RecurrenceRequest request) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(taskId, user);
        RecurrenceRule rule = task.getRecurrenceRule() != null ? task.getRecurrenceRule() : ruleRepository.findByTaskId(taskId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        if (rule.getTask().getDueAt() == null) throw new ApiException("VALIDATION_ERROR", "A task needs a due date before it can repeat", 400);
        purgeFutureGenerated(rule, Instant.now());
        apply(rule, request, rule.getTask().getDueAt(), user.getTimezone());
        rule.setStatus(RecurrenceStatus.ACTIVE);
        rule = ruleRepository.save(rule);
        generate(rule, Instant.now(), horizon(rule.getTask().getDueAt()));
        return response(rule);
    }

    @Transactional
    public RecurrenceResponse updateEventRule(Authentication auth, UUID eventId, RecurrenceRequest request) {
        User user = authService.currentUser(auth);
        CalendarEvent event = ownedEvent(eventId, user);
        RecurrenceRule rule = event.getRecurrenceRule() != null ? event.getRecurrenceRule() : ruleRepository.findByEventId(eventId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        purgeFutureGenerated(rule, Instant.now());
        apply(rule, request, rule.getEvent().getStartAt(), user.getTimezone());
        rule.setStatus(RecurrenceStatus.ACTIVE);
        rule = ruleRepository.save(rule);
        generate(rule, Instant.now(), horizon(rule.getEvent().getStartAt()));
        return response(rule);
    }

    @Transactional(readOnly = true)
    public RecurrenceResponse getTaskRule(Authentication auth, UUID taskId) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(taskId, user);
        RecurrenceRule rule = task.getRecurrenceRule() != null ? task.getRecurrenceRule() : ruleRepository.findByTaskId(taskId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        return response(rule);
    }

    @Transactional(readOnly = true)
    public RecurrenceResponse getEventRule(Authentication auth, UUID eventId) {
        User user = authService.currentUser(auth);
        CalendarEvent event = ownedEvent(eventId, user);
        RecurrenceRule rule = event.getRecurrenceRule() != null ? event.getRecurrenceRule() : ruleRepository.findByEventId(eventId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        return response(rule);
    }

    @Transactional
    public void cancelTaskSeries(Authentication auth, UUID taskId) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(taskId, user);
        RecurrenceRule rule = task.getRecurrenceRule() != null ? task.getRecurrenceRule() : ruleRepository.findByTaskId(taskId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        rule.setStatus(RecurrenceStatus.CANCELLED);
        ruleRepository.save(rule);
        reminderService.cancelTaskSeriesReminders(task.getId());
        for (Task occurrence : taskRepository.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), Instant.now())) {
            if (occurrence.getStatus() != TaskStatus.COMPLETED) { occurrence.setStatus(TaskStatus.CANCELLED); reminderService.taskChanged(occurrence); }
        }
    }

    @Transactional
    public void cancelEventSeries(Authentication auth, UUID eventId) {
        User user = authService.currentUser(auth);
        CalendarEvent event = ownedEvent(eventId, user);
        RecurrenceRule rule = event.getRecurrenceRule() != null ? event.getRecurrenceRule() : ruleRepository.findByEventId(eventId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Recurrence rule not found", 404));
        requireOwnedRule(rule, user);
        rule.setStatus(RecurrenceStatus.CANCELLED);
        ruleRepository.save(rule);
        reminderService.cancelEventSeriesReminders(event.getId());
        for (CalendarEvent occurrence : eventRepository.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), Instant.now())) {
            occurrence.setStatus(EventStatus.CANCELLED); reminderService.eventChanged(occurrence);
        }
    }

    @Transactional
    public void generateUpcoming(UUID userId, Instant from, Instant to) {
        for (RecurrenceRule rule : ruleRepository.findAllByUserIdAndStatus(userId, RecurrenceStatus.ACTIVE)) generate(rule, from, to);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveTaskSeries(UUID taskId) {
        return ruleRepository.findByTaskId(taskId).map(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).orElse(false);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveEventSeries(UUID eventId) {
        return ruleRepository.findByEventId(eventId).map(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).orElse(false);
    }

    @Transactional
    public void refreshTaskSeries(Task root) {
        ruleRepository.findByTaskId(root.getId()).filter(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).ifPresent(rule -> {
            purgeFutureGenerated(rule, Instant.now());
            generate(rule, Instant.now(), horizon(root.getDueAt()));
        });
    }

    @Transactional
    public void refreshEventSeries(CalendarEvent root) {
        ruleRepository.findByEventId(root.getId()).filter(rule -> rule.getStatus() == RecurrenceStatus.ACTIVE).ifPresent(rule -> {
            purgeFutureGenerated(rule, Instant.now());
            generate(rule, Instant.now(), horizon(root.getStartAt()));
        });
    }

    private void generate(RecurrenceRule rule, Instant from, Instant requestedTo) {
        if (rule.getStatus() != RecurrenceStatus.ACTIVE) return;
        Instant maxHorizon = from.plus(Duration.ofDays(365L * 5));
        Instant to = requestedTo.isAfter(maxHorizon) ? maxHorizon : requestedTo;
        ZoneId zone = ZoneId.of(rule.getTimezone());
        Instant base = rule.getTask() != null ? rule.getTask().getDueAt() : rule.getEvent().getStartAt();
        if (base == null) return;
        LocalDateTime localBase = LocalDateTime.ofInstant(base, zone);
        Duration eventDuration = rule.getEvent() == null ? null : Duration.between(rule.getEvent().getStartAt(), rule.getEvent().getEndAt());
        for (LocalDateTime localOccurrence : occurrences(rule, localBase, from, to, zone)) {
            Instant occurrenceAt = localOccurrence.atZone(zone).toInstant();
            if (!occurrenceAt.isAfter(base) || occurrenceAt.isBefore(from) || !occurrenceAt.isBefore(to)) continue;
            if (rule.getTask() != null) {
                if (taskRepository.existsByRecurrenceRuleIdAndRecurrenceOccurrenceAt(rule.getId(), occurrenceAt)) continue;
                Task root = rule.getTask();
                Task occurrence = new Task();
                occurrence.setUser(root.getUser()); occurrence.setCategory(root.getCategory()); occurrence.setTitle(root.getTitle());
                occurrence.setDescription(root.getDescription()); occurrence.setPriority(root.getPriority());
                occurrence.setStatus(TaskStatus.PENDING); occurrence.setDueAt(occurrenceAt);
                occurrence.setEstimatedMinutes(root.getEstimatedMinutes()); occurrence.setRecurrenceRule(rule);
                occurrence.setRecurrenceOccurrenceAt(occurrenceAt); taskRepository.save(occurrence);
                reminderService.copyForOccurrence(root, occurrence);
            } else {
                if (eventRepository.existsByRecurrenceRuleIdAndRecurrenceOccurrenceAt(rule.getId(), occurrenceAt)) continue;
                CalendarEvent root = rule.getEvent();
                Instant endAt = occurrenceAt.plus(eventDuration);
                if (eventRepository.existsOverlap(rule.getUser().getId(), EventStatus.SCHEDULED, occurrenceAt, endAt, null)) continue;
                CalendarEvent occurrence = new CalendarEvent();
                occurrence.setUser(root.getUser()); occurrence.setTitle(root.getTitle()); occurrence.setDescription(root.getDescription());
                occurrence.setStartAt(occurrenceAt); occurrence.setEndAt(endAt); occurrence.setEventType(root.getEventType());
                occurrence.setLocation(root.getLocation()); occurrence.setStatus(EventStatus.SCHEDULED);
                occurrence.setRecurrenceRule(rule); occurrence.setRecurrenceOccurrenceAt(occurrenceAt); eventRepository.save(occurrence);
                reminderService.copyForOccurrence(root, occurrence);
            }
        }
    }

    private List<LocalDateTime> occurrences(RecurrenceRule rule, LocalDateTime base, Instant from, Instant to, ZoneId zone) {
        LocalDate until = LocalDateTime.ofInstant(to, zone).toLocalDate();
        if (rule.getEndDate() != null && rule.getEndDate().isBefore(until)) until = rule.getEndDate();
        List<LocalDateTime> result = new ArrayList<>();
        if (rule.getFrequency() == RecurrenceFrequency.MONTHLY) {
            long monthsFromBase = ChronoUnit.MONTHS.between(YearMonth.from(base), YearMonth.from(LocalDateTime.ofInstant(from, zone)));
            long firstInterval = monthsFromBase >= rule.getInterval()
                    ? Math.max(rule.getInterval(), (monthsFromBase / rule.getInterval()) * rule.getInterval() - rule.getInterval())
                    : rule.getInterval();
            for (long i = firstInterval; ; i += rule.getInterval()) {
                YearMonth month = YearMonth.from(base).plusMonths(i);
                if (month.atDay(1).isAfter(until)) break;
                LocalDate date = month.atDay(Math.min(base.getDayOfMonth(), month.lengthOfMonth()));
                if (rule.getEndDate() != null && date.isAfter(rule.getEndDate())) break;
                result.add(LocalDateTime.of(date, base.toLocalTime()));
            }
        } else {
            Set<DayOfWeek> weekdays = new HashSet<>();
            if (rule.getFrequency() == RecurrenceFrequency.WEEKLY) {
                if (rule.getDaysOfWeek() == null || rule.getDaysOfWeek().isBlank()) weekdays.add(base.getDayOfWeek());
                else for (String day : rule.getDaysOfWeek().split(",")) weekdays.add(DayOfWeek.valueOf(day));
            }
            LocalDate firstScan = base.toLocalDate().plusDays(1);
            LocalDate nearFrom = LocalDateTime.ofInstant(from, zone).toLocalDate().minusDays(1);
            if (nearFrom.isAfter(firstScan)) firstScan = nearFrom;
            for (LocalDate date = firstScan; !date.isAfter(until); date = date.plusDays(1)) {
                if (rule.getEndDate() != null && date.isAfter(rule.getEndDate())) break;
                long days = ChronoUnit.DAYS.between(base.toLocalDate(), date);
                long weeks = ChronoUnit.WEEKS.between(base.toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)),
                        date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)));
                boolean matches = rule.getFrequency() == RecurrenceFrequency.DAILY
                        ? days % rule.getInterval() == 0
                        : weeks % rule.getInterval() == 0 && weekdays.contains(date.getDayOfWeek());
                if (matches) result.add(LocalDateTime.of(date, base.toLocalTime()));
            }
        }
        return result;
    }

    private void purgeFutureGenerated(RecurrenceRule rule, Instant from) {
        if (rule.getTask() != null) {
            for (Task occurrence : taskRepository.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), from)) {
                if (occurrence.getStatus() != TaskStatus.COMPLETED) taskRepository.delete(occurrence);
            }
        } else {
            for (CalendarEvent occurrence : eventRepository.findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(rule.getId(), from)) {
                eventRepository.delete(occurrence);
            }
        }
    }

    private void apply(RecurrenceRule rule, RecurrenceRequest request, Instant startsAt, String fallbackTimezone) {
        if (request.interval() < 1 || request.interval() > 365) throw new ApiException("VALIDATION_ERROR", "interval must be between 1 and 365", 400);
        String timezone = request.timezone() == null || request.timezone().isBlank() ? fallbackTimezone : request.timezone().trim();
        ZoneId zone;
        try { zone = ZoneId.of(timezone); }
        catch (Exception e) { throw new ApiException("VALIDATION_ERROR", "Invalid recurrence timezone", 400); }
        LocalDate startDate = LocalDateTime.ofInstant(startsAt, zone).toLocalDate();
        if (request.endDate() != null && request.endDate().isBefore(startDate)) throw new ApiException("VALIDATION_ERROR", "endDate must be on or after the series start date", 400);
        List<DayOfWeek> days = request.daysOfWeek() == null ? List.of() : request.daysOfWeek().stream().distinct().sorted().toList();
        if (request.daysOfWeek() != null && days.size() != request.daysOfWeek().size()) throw new ApiException("VALIDATION_ERROR", "daysOfWeek cannot contain duplicates", 400);
        if (request.frequency() == RecurrenceFrequency.WEEKLY && days.isEmpty()) days = List.of(DayOfWeek.from(LocalDateTime.ofInstant(startsAt, zone)));
        if (request.frequency() != RecurrenceFrequency.WEEKLY && !days.isEmpty()) throw new ApiException("VALIDATION_ERROR", "daysOfWeek is only supported for WEEKLY recurrence", 400);
        rule.setFrequency(request.frequency()); rule.setInterval(request.interval());
        rule.setDaysOfWeek(days.isEmpty() ? null : String.join(",", days.stream().map(Enum::name).toList()));
        rule.setEndDate(request.endDate()); rule.setTimezone(zone.getId());
    }

    private Instant horizon(Instant anchor) { Instant future = Instant.now().plus(365, ChronoUnit.DAYS); return anchor.isAfter(future) ? anchor.plus(365, ChronoUnit.DAYS) : future; }
    private Task ownedTask(UUID id, User user) { return taskRepository.findByIdAndUserId(id, user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404)); }
    private CalendarEvent ownedEvent(UUID id, User user) { return eventRepository.findByIdAndUserId(id, user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Calendar event not found", 404)); }
    private void requireOwnedRule(RecurrenceRule rule, User user) { if (!rule.getUser().getId().equals(user.getId())) throw new ApiException("NOT_FOUND", "Recurrence rule not found", 404); }
    private RecurrenceResponse response(RecurrenceRule rule) {
        List<DayOfWeek> days = rule.getDaysOfWeek() == null ? List.of() : Arrays.stream(rule.getDaysOfWeek().split(",")).map(DayOfWeek::valueOf).toList();
        return new RecurrenceResponse(rule.getId(), rule.getTask() == null ? null : rule.getTask().getId(),
                rule.getEvent() == null ? null : rule.getEvent().getId(), rule.getFrequency(), rule.getInterval(), days,
                rule.getEndDate(), rule.getTimezone(), rule.getStatus(), rule.getCreatedAt(), rule.getUpdatedAt());
    }
}
