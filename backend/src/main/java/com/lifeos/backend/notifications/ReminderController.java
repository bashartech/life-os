package com.lifeos.backend.notifications;

import com.lifeos.backend.notifications.dto.ReminderRequest;
import com.lifeos.backend.notifications.dto.ReminderResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reminders")
@Tag(name = "Reminders", description = "In-app reminder scheduling and management")
public class ReminderController {
    private final ReminderService service;
    public ReminderController(ReminderService service) { this.service = service; }
    @GetMapping public List<ReminderResponse> list(Authentication auth) { return service.list(auth); }
    @PostMapping public ResponseEntity<ReminderResponse> create(Authentication auth, @Valid @RequestBody ReminderRequest request) { return ResponseEntity.status(HttpStatus.CREATED).body(service.create(auth, request)); }
    @PutMapping("/{id}") public ReminderResponse update(Authentication auth, @PathVariable UUID id, @Valid @RequestBody ReminderRequest request) { return service.update(auth, id, request); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) { service.delete(auth, id); return ResponseEntity.noContent().build(); }
}
