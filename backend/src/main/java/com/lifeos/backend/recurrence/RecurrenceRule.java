package com.lifeos.backend.recurrence;

import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.calendar.CalendarEvent;
import com.lifeos.backend.users.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "recurrence_rules", indexes = @Index(name = "idx_recurrence_user_status", columnList = "user_id,status"))
public class RecurrenceRule {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) private User user;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "task_id", unique = true) private Task task;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "event_id", unique = true) private CalendarEvent event;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private RecurrenceFrequency frequency;
    @Column(name = "interval_value", nullable = false) private int interval;
    @Column(name = "days_of_week", length = 80) private String daysOfWeek;
    @Column(name = "end_date") private LocalDate endDate;
    @Column(nullable = false, length = 80) private String timezone;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 12) private RecurrenceStatus status = RecurrenceStatus.ACTIVE;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @PrePersist void onCreate() { Instant now = Instant.now(); if (createdAt == null) createdAt = now; if (updatedAt == null) updatedAt = now; }
    @PreUpdate void onUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Task getTask() { return task; }
    public void setTask(Task task) { this.task = task; }
    public CalendarEvent getEvent() { return event; }
    public void setEvent(CalendarEvent event) { this.event = event; }
    public RecurrenceFrequency getFrequency() { return frequency; }
    public void setFrequency(RecurrenceFrequency frequency) { this.frequency = frequency; }
    public int getInterval() { return interval; }
    public void setInterval(int interval) { this.interval = interval; }
    public String getDaysOfWeek() { return daysOfWeek; }
    public void setDaysOfWeek(String daysOfWeek) { this.daysOfWeek = daysOfWeek; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public RecurrenceStatus getStatus() { return status; }
    public void setStatus(RecurrenceStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
