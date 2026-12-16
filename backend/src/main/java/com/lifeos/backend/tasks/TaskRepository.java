package com.lifeos.backend.tasks;

import java.util.Optional;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;

public interface TaskRepository extends JpaRepository<Task, UUID>, JpaSpecificationExecutor<Task>, TaskSearchRepository {
    Optional<Task> findByIdAndUserId(UUID id, UUID userId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Task t where t.id = :id and t.user.id = :userId")
    Optional<Task> findByIdAndUserIdForUpdate(@Param("id") UUID id, @Param("userId") UUID userId);
    long countByUserId(UUID userId);
    boolean existsByUserIdAndTitleIgnoreCaseAndStatusIn(UUID userId, String title, Collection<TaskStatus> statuses);
    long countByUserIdAndStatusIn(UUID userId, Collection<TaskStatus> statuses);
    long countByUserIdAndDueAtBeforeAndStatusIn(UUID userId, Instant before, Collection<TaskStatus> statuses);
    List<Task> findAllByUserIdAndDueAtGreaterThanEqualAndDueAtLessThanOrderByDueAtAsc(
            UUID userId, Instant from, Instant to);
    List<Task> findTop5ByUserIdOrderByUpdatedAtDesc(UUID userId);
    List<Task> findTop20ByUserIdAndStatusInOrderByDueAtAsc(UUID userId, Collection<TaskStatus> statuses);
    boolean existsByRecurrenceRuleIdAndRecurrenceOccurrenceAt(UUID recurrenceRuleId, Instant recurrenceOccurrenceAt);
    List<Task> findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(UUID recurrenceRuleId, Instant from);
}
