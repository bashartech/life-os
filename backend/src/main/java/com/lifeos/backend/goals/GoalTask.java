package com.lifeos.backend.goals;

import com.lifeos.backend.tasks.Task;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "goal_tasks", uniqueConstraints = @UniqueConstraint(name = "uq_goal_tasks_goal_task", columnNames = {"goal_id", "task_id"}))
public class GoalTask {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "goal_id", nullable = false) private Goal goal;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "task_id", nullable = false) private Task task;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @PrePersist void onCreate() { if (createdAt == null) createdAt = Instant.now(); }
    public GoalTask() { }
    public GoalTask(Goal goal, Task task) { this.goal = goal; this.task = task; }
    public UUID getId() { return id; }
    public Goal getGoal() { return goal; }
    public Task getTask() { return task; }
}
