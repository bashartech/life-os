package com.lifeos.backend.goals;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GoalRepository extends JpaRepository<Goal, UUID> {
    Optional<Goal> findByIdAndUserId(UUID id, UUID userId);
    List<Goal> findAllByUserIdOrderByUpdatedAtDesc(UUID userId);
    long countByUserIdAndStatus(UUID userId, GoalStatus status);
}
