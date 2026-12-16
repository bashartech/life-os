package com.lifeos.backend.goals;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MilestoneRepository extends JpaRepository<Milestone, UUID> {
    List<Milestone> findAllByGoalIdOrderByDueDateAscCreatedAtAsc(UUID goalId);
    Optional<Milestone> findByIdAndGoalId(UUID id, UUID goalId);
    long countByGoalId(UUID goalId);
    long countByGoalIdAndStatus(UUID goalId, MilestoneStatus status);
}
