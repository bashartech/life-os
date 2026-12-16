package com.lifeos.backend.notifications;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.notifications.dto.NotificationResponse;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {
    private final NotificationRepository repository;
    private final AuthService authService;
    public NotificationService(NotificationRepository repository, AuthService authService) { this.repository = repository; this.authService = authService; }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(Authentication auth) {
        User user = authService.currentUser(auth);
        return repository.findTop100ByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::response).toList();
    }
    @Transactional(readOnly = true)
    public long unreadCount(Authentication auth) { return repository.countByUserIdAndReadAtIsNull(authService.currentUser(auth).getId()); }
    @Transactional
    public NotificationResponse markRead(Authentication auth, UUID id, boolean read) {
        User user = authService.currentUser(auth);
        Notification item = repository.findByIdAndUserId(id, user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Notification not found", 404));
        item.setReadAt(read ? (item.getReadAt() == null ? Instant.now() : item.getReadAt()) : null);
        return response(item);
    }
    private NotificationResponse response(Notification item) { return new NotificationResponse(item.getId(), item.getReminder() == null ? null : item.getReminder().getId(), item.getTitle(), item.getMessage(), item.getType(), item.getReadAt(), item.getCreatedAt()); }
}
