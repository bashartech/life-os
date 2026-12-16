package com.lifeos.backend.notifications;

import com.lifeos.backend.calendar.CalendarEvent;
import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.users.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reminders", indexes = @Index(name = "idx_reminders_due", columnList = "status,scheduled_at"))
public class Reminder {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) private User user;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "task_id") private Task task;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "event_id") private CalendarEvent event;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "source_reminder_id") private Reminder sourceReminder;
    @Enumerated(EnumType.STRING) @Column(name = "reminder_type", nullable = false, length = 24) private ReminderType type;
    @Column(name = "recurring_template", nullable = false) private boolean recurringTemplate;
    @Column(name = "scheduled_at", nullable = false) private Instant scheduledAt;
    @Column(name = "lead_minutes") private Integer leadMinutes;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private ReminderStatus status = ReminderStatus.PENDING;
    @Column(name = "processing_started_at") private Instant processingStartedAt;
    @Column(name = "sent_at") private Instant sentAt;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @PrePersist void onCreate() { Instant now = Instant.now(); if (createdAt == null) createdAt = now; if (updatedAt == null) updatedAt = now; }
    @PreUpdate void onUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; } public User getUser() { return user; } public void setUser(User value) { user = value; }
    public Task getTask() { return task; } public void setTask(Task value) { task = value; }
    public CalendarEvent getEvent() { return event; } public void setEvent(CalendarEvent value) { event = value; }
    public Reminder getSourceReminder() { return sourceReminder; } public void setSourceReminder(Reminder value) { sourceReminder = value; }
    public ReminderType getType() { return type; } public void setType(ReminderType value) { type = value; }
    public boolean isRecurringTemplate() { return recurringTemplate; } public void setRecurringTemplate(boolean value) { recurringTemplate = value; }
    public Instant getScheduledAt() { return scheduledAt; } public void setScheduledAt(Instant value) { scheduledAt = value; }
    public Integer getLeadMinutes() { return leadMinutes; } public void setLeadMinutes(Integer value) { leadMinutes = value; }
    public ReminderStatus getStatus() { return status; } public void setStatus(ReminderStatus value) { status = value; }
    public Instant getProcessingStartedAt() { return processingStartedAt; } public void setProcessingStartedAt(Instant value) { processingStartedAt = value; }
    public Instant getSentAt() { return sentAt; } public void setSentAt(Instant value) { sentAt = value; }
    public Instant getCreatedAt() { return createdAt; } public Instant getUpdatedAt() { return updatedAt; }
}
