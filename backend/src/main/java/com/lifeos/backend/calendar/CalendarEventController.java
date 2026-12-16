package com.lifeos.backend.calendar;

import com.lifeos.backend.calendar.dto.CalendarEventRequest;
import com.lifeos.backend.calendar.dto.CalendarEventResponse;
import com.lifeos.backend.calendar.dto.EventStatusRequest;
import com.lifeos.backend.recurrence.RecurrenceService;
import com.lifeos.backend.recurrence.dto.RecurrenceRequest;
import com.lifeos.backend.recurrence.dto.RecurrenceResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/calendar/events")
@Tag(name = "Calendar events", description = "Appointments, events, and recurring event series")
public class CalendarEventController {
    private final CalendarEventService service;
    private final RecurrenceService recurrenceService;
    public CalendarEventController(CalendarEventService service, RecurrenceService recurrenceService) { this.service = service; this.recurrenceService = recurrenceService; }

    @GetMapping public List<CalendarEventResponse> list(Authentication auth,
            @RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to) {
        return service.list(auth, from, to);
    }
    @GetMapping("/{id}") public CalendarEventResponse get(Authentication auth, @PathVariable UUID id) { return service.get(auth, id); }
    @PostMapping public ResponseEntity<CalendarEventResponse> create(Authentication auth, @Valid @RequestBody CalendarEventRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(auth, request));
    }
    @PutMapping("/{id}") public CalendarEventResponse update(Authentication auth, @PathVariable UUID id,
                                                               @Valid @RequestBody CalendarEventRequest request) {
        return service.update(auth, id, request);
    }
    @PatchMapping("/{id}/status") public CalendarEventResponse updateStatus(Authentication auth, @PathVariable UUID id,
                                                                              @Valid @RequestBody EventStatusRequest request) {
        return service.updateStatus(auth, id, request.status());
    }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) {
        service.delete(auth, id); return ResponseEntity.noContent().build();
    }
    @PostMapping("/{id}/recurrence") public ResponseEntity<RecurrenceResponse> createRecurrence(Authentication auth,
            @PathVariable UUID id, @Valid @RequestBody RecurrenceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(recurrenceService.createEventRule(auth, id, request));
    }
    @GetMapping("/{id}/recurrence") public RecurrenceResponse getRecurrence(Authentication auth, @PathVariable UUID id) {
        return recurrenceService.getEventRule(auth, id);
    }
    @PutMapping("/{id}/recurrence") public RecurrenceResponse updateRecurrence(Authentication auth, @PathVariable UUID id,
            @Valid @RequestBody RecurrenceRequest request) { return recurrenceService.updateEventRule(auth, id, request); }
    @DeleteMapping("/{id}/recurrence") public ResponseEntity<Void> cancelRecurrence(Authentication auth, @PathVariable UUID id) {
        recurrenceService.cancelEventSeries(auth, id); return ResponseEntity.noContent().build();
    }
}
