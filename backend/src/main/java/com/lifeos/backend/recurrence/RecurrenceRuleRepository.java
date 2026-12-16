package com.lifeos.backend.recurrence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecurrenceRuleRepository extends JpaRepository<RecurrenceRule, UUID> {
    Optional<RecurrenceRule> findByTaskId(UUID taskId);
    Optional<RecurrenceRule> findByEventId(UUID eventId);
    List<RecurrenceRule> findAllByUserIdAndStatus(UUID userId, RecurrenceStatus status);
}
