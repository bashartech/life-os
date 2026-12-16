package com.lifeos.backend.notifications;

import com.lifeos.backend.notifications.dto.NotificationResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Notifications", description = "In-app notifications and read state")
public class NotificationController {
    private final NotificationService service;
    public NotificationController(NotificationService service) { this.service = service; }
    @GetMapping public List<NotificationResponse> list(Authentication auth) { return service.list(auth); }
    @GetMapping("/unread-count") public UnreadCount unreadCount(Authentication auth) { return new UnreadCount(service.unreadCount(auth)); }
    @PatchMapping("/{id}") public NotificationResponse markRead(Authentication auth, @PathVariable UUID id, @Valid @RequestBody ReadRequest request) { return service.markRead(auth, id, request.read()); }
    public record ReadRequest(@NotNull Boolean read) { }
    public record UnreadCount(long count) { }
}
