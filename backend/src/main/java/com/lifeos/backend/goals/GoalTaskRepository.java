package com.lifeos.backend.goals;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GoalTaskRepository extends JpaRepository<GoalTask, UUID> {
    List<GoalTask> findAllByGoalIdOrderByCreatedAtAsc(UUID goalId);
    Optional<GoalTask> findByGoalIdAndTaskId(UUID goalId, UUID taskId);
    long countByGoalId(UUID goalId);
    long countByGoalIdAndTaskStatus(UUID goalId, com.lifeos.backend.tasks.TaskStatus status);
    void deleteByGoalIdAndTaskId(UUID goalId, UUID taskId);
}
