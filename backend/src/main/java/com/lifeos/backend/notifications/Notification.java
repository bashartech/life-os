package com.lifeos.backend.notifications;

import com.lifeos.backend.users.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notifications", indexes = @Index(name = "idx_notifications_user_created", columnList = "user_id,created_at"))
public class Notification {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) private User user;
    @OneToOne(fetch = FetchType.LAZY) @JoinColumn(name = "reminder_id", unique = true) private Reminder reminder;
    @Column(nullable = false, length = 200) private String title;
    @Column(nullable = false, length = 1000) private String message;
    @Enumerated(EnumType.STRING) @Column(name = "notification_type", nullable = false, length = 24) private NotificationType type;
    @Column(name = "read_at") private Instant readAt;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @PrePersist void onCreate() { if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; } public User getUser() { return user; } public void setUser(User value) { user = value; }
    public Reminder getReminder() { return reminder; } public void setReminder(Reminder value) { reminder = value; }
    public String getTitle() { return title; } public void setTitle(String value) { title = value; }
    public String getMessage() { return message; } public void setMessage(String value) { message = value; }
    public NotificationType getType() { return type; } public void setType(NotificationType value) { type = value; }
    public Instant getReadAt() { return readAt; } public void setReadAt(Instant value) { readAt = value; }
    public Instant getCreatedAt() { return createdAt; }
}
