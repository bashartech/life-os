package com.lifeos.backend.calendar;

import com.lifeos.backend.users.User;
import com.lifeos.backend.recurrence.RecurrenceRule;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "calendar_events", indexes = @Index(name = "idx_calendar_events_user_start_at", columnList = "user_id,start_at"))
public class CalendarEvent {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) private User user;
    @Column(nullable = false, length = 200) private String title;
    @Column(length = 5000) private String description;
    @Column(name = "start_at", nullable = false) private Instant startAt;
    @Column(name = "end_at", nullable = false) private Instant endAt;
    @Enumerated(EnumType.STRING) @Column(name = "event_type", nullable = false, length = 20) private EventType eventType;
    @Column(length = 255) private String location;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private EventStatus status = EventStatus.SCHEDULED;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "recurrence_rule_id") private RecurrenceRule recurrenceRule;
    @Column(name = "recurrence_occurrence_at") private Instant recurrenceOccurrenceAt;
    @Column(name = "recurrence_exception", nullable = false) private boolean recurrenceException;

    @PrePersist void onCreate() { Instant now = Instant.now(); if (createdAt == null) createdAt = now; if (updatedAt == null) updatedAt = now; title = title.trim(); }
    @PreUpdate void onUpdate() { updatedAt = Instant.now(); title = title.trim(); }
    public UUID getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Instant getStartAt() { return startAt; }
    public void setStartAt(Instant startAt) { this.startAt = startAt; }
    public Instant getEndAt() { return endAt; }
    public void setEndAt(Instant endAt) { this.endAt = endAt; }
    public EventType getEventType() { return eventType; }
    public void setEventType(EventType eventType) { this.eventType = eventType; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public EventStatus getStatus() { return status; }
    public void setStatus(EventStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public RecurrenceRule getRecurrenceRule() { return recurrenceRule; }
    public void setRecurrenceRule(RecurrenceRule recurrenceRule) { this.recurrenceRule = recurrenceRule; }
    public Instant getRecurrenceOccurrenceAt() { return recurrenceOccurrenceAt; }
    public void setRecurrenceOccurrenceAt(Instant recurrenceOccurrenceAt) { this.recurrenceOccurrenceAt = recurrenceOccurrenceAt; }
    public boolean isRecurrenceException() { return recurrenceException; }
    public void setRecurrenceException(boolean recurrenceException) { this.recurrenceException = recurrenceException; }
}
