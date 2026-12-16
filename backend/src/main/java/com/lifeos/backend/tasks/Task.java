package com.lifeos.backend.tasks;

import com.lifeos.backend.categories.Category;
import com.lifeos.backend.users.User;
import com.lifeos.backend.recurrence.RecurrenceRule;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tasks", indexes = {
        @Index(name = "idx_tasks_user_due_at", columnList = "user_id,due_at"),
        @Index(name = "idx_tasks_user_status", columnList = "user_id,status"),
        @Index(name = "idx_tasks_category_id", columnList = "category_id")
})
public class Task {
    @Id @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 5000)
    private String description;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10)
    private TaskPriority priority = TaskPriority.MEDIUM;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private TaskStatus status = TaskStatus.PENDING;

    @Column(name = "due_at") private Instant dueAt;
    @Column(name = "estimated_minutes") private Integer estimatedMinutes;
    @Column(name = "completed_at") private Instant completedAt;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "recurrence_rule_id") private RecurrenceRule recurrenceRule;
    @Column(name = "recurrence_occurrence_at") private Instant recurrenceOccurrenceAt;
    @Column(name = "recurrence_exception", nullable = false) private boolean recurrenceException;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (title != null) title = title.trim();
        if (description != null) description = description.trim();
        if (status == TaskStatus.COMPLETED && completedAt == null) completedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
        if (title != null) title = title.trim();
        if (description != null) description = description.trim();
    }

    public UUID getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public TaskPriority getPriority() { return priority; }
    public void setPriority(TaskPriority priority) { this.priority = priority; }
    public TaskStatus getStatus() { return status; }
    public void setStatus(TaskStatus status) { this.status = status; }
    public Instant getDueAt() { return dueAt; }
    public void setDueAt(Instant dueAt) { this.dueAt = dueAt; }
    public Integer getEstimatedMinutes() { return estimatedMinutes; }
    public void setEstimatedMinutes(Integer estimatedMinutes) { this.estimatedMinutes = estimatedMinutes; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public RecurrenceRule getRecurrenceRule() { return recurrenceRule; }
    public void setRecurrenceRule(RecurrenceRule recurrenceRule) { this.recurrenceRule = recurrenceRule; }
    public Instant getRecurrenceOccurrenceAt() { return recurrenceOccurrenceAt; }
    public void setRecurrenceOccurrenceAt(Instant recurrenceOccurrenceAt) { this.recurrenceOccurrenceAt = recurrenceOccurrenceAt; }
    public boolean isRecurrenceException() { return recurrenceException; }
    public void setRecurrenceException(boolean recurrenceException) { this.recurrenceException = recurrenceException; }
}
