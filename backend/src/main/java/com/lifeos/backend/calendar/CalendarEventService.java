package com.lifeos.backend.calendar;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.calendar.dto.CalendarEventRequest;
import com.lifeos.backend.calendar.dto.CalendarEventResponse;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.recurrence.RecurrenceService;
import com.lifeos.backend.notifications.ReminderService;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CalendarEventService {
    private final CalendarEventRepository repository;
    private final AuthService authService;
    private final RecurrenceService recurrenceService;
    private final ReminderService reminderService;

    public CalendarEventService(CalendarEventRepository repository, AuthService authService, RecurrenceService recurrenceService, ReminderService reminderService) {
        this.repository = repository;
        this.authService = authService;
        this.recurrenceService = recurrenceService;
        this.reminderService = reminderService;
    }

    @Transactional
    public List<CalendarEventResponse> list(Authentication auth, Instant from, Instant to) {
        User user = authService.currentUser(auth);
        if ((from == null) != (to == null)) throw new ApiException("VALIDATION_ERROR", "Both from and to are required for a date range", 400);
        boolean allEvents = from == null;
        Instant now = Instant.now();
        if (from == null) { from = now; to = now.plusSeconds(365L * 24 * 60 * 60); }
        if (!from.isBefore(to)) throw new ApiException("VALIDATION_ERROR", "from must be before to", 400);
        recurrenceService.generateUpcoming(user.getId(), from, to);
        if (allEvents) return repository.findAllByUserIdOrderByStartAtAsc(user.getId()).stream().map(this::toResponse).toList();
        return repository.findAllByUserIdAndStartAtGreaterThanEqualAndStartAtLessThanOrderByStartAtAsc(user.getId(), from, to)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public CalendarEventResponse get(Authentication auth, UUID id) {
        return toResponse(ownedEvent(id, authService.currentUser(auth)));
    }

    @Transactional
    public CalendarEventResponse create(Authentication auth, CalendarEventRequest request) {
        User user = authService.currentUser(auth);
        validateTimes(request.startAt(), request.endAt());
        EventStatus status = request.status() == null ? EventStatus.SCHEDULED : request.status();
        ensureNoConflict(user.getId(), request.startAt(), request.endAt(), status, null);
        CalendarEvent event = new CalendarEvent();
        event.setUser(user);
        apply(event, request, status);
        return toResponse(repository.save(event));
    }

    @Transactional
    public CalendarEventResponse update(Authentication auth, UUID id, CalendarEventRequest request) {
        User user = authService.currentUser(auth);
        CalendarEvent event = ownedEvent(id, user);
        boolean seriesRoot = event.getRecurrenceRule() == null && recurrenceService.hasActiveEventSeries(id);
        validateTimes(request.startAt(), request.endAt());
        EventStatus status = request.status() == null ? event.getStatus() : request.status();
        ensureNoConflict(user.getId(), request.startAt(), request.endAt(), status, event.getId());
        apply(event, request, status);
        if (event.getRecurrenceRule() != null) event.setRecurrenceException(true);
        repository.save(event);
        reminderService.eventChanged(event);
        if (seriesRoot) recurrenceService.refreshEventSeries(event);
        return toResponse(event);
    }

    @Transactional
    public CalendarEventResponse updateStatus(Authentication auth, UUID id, EventStatus status) {
        User user = authService.currentUser(auth);
        CalendarEvent event = ownedEvent(id, user);
        ensureNoConflict(user.getId(), event.getStartAt(), event.getEndAt(), status, event.getId());
        event.setStatus(status);
        if (event.getRecurrenceRule() != null) event.setRecurrenceException(true);
        reminderService.eventChanged(event);
        return toResponse(repository.save(event));
    }

    @Transactional
    public void delete(Authentication auth, UUID id) {
        CalendarEvent event = ownedEvent(id, authService.currentUser(auth));
        if (event.getRecurrenceRule() != null) {
            event.setStatus(EventStatus.CANCELLED);
            event.setRecurrenceException(true);
            reminderService.eventChanged(event);
        } else repository.delete(event);
    }

    private void apply(CalendarEvent event, CalendarEventRequest request, EventStatus status) {
        event.setTitle(request.title().trim());
        event.setDescription(clean(request.description()));
        event.setStartAt(request.startAt());
        event.setEndAt(request.endAt());
        event.setEventType(request.eventType());
        event.setLocation(clean(request.location()));
        event.setStatus(status);
    }

    private void validateTimes(Instant start, Instant end) {
        if (start == null || end == null || !start.isBefore(end)) {
            throw new ApiException("VALIDATION_ERROR", "startAt must be before endAt", 400);
        }
    }

    private void ensureNoConflict(UUID userId, Instant start, Instant end, EventStatus status, UUID excludeId) {
        if (status == EventStatus.SCHEDULED && repository.existsOverlap(userId, EventStatus.SCHEDULED, start, end, excludeId)) {
            throw new ApiException("EVENT_CONFLICT", "This event overlaps another scheduled event", 409);
        }
    }

    private CalendarEvent ownedEvent(UUID id, User user) {
        return repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Calendar event not found", 404));
    }

    private String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private CalendarEventResponse toResponse(CalendarEvent e) {
        return new CalendarEventResponse(e.getId(), e.getTitle(), e.getDescription(), e.getStartAt(), e.getEndAt(),
                e.getEventType(), e.getLocation(), e.getStatus(), e.getCreatedAt(), e.getUpdatedAt(),
                e.getRecurrenceRule() == null ? null : e.getRecurrenceRule().getEvent().getId(), e.getRecurrenceOccurrenceAt());
    }
}
