package com.lifeos.backend.notifications;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReminderRepository extends JpaRepository<Reminder, UUID> {
    List<Reminder> findAllByUserIdAndStatusOrderByScheduledAtAsc(UUID userId, ReminderStatus status);
    List<Reminder> findTop5ByUserIdAndStatusAndScheduledAtGreaterThanEqualOrderByScheduledAtAsc(UUID userId, ReminderStatus status, Instant now);
    List<Reminder> findTop100ByStatusAndScheduledAtLessThanEqualOrderByScheduledAtAsc(ReminderStatus status, Instant at);
    List<Reminder> findAllByTaskIdAndStatus(UUID taskId, ReminderStatus status);
    List<Reminder> findAllByEventIdAndStatus(UUID eventId, ReminderStatus status);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reminder r where r.id = :id")
    java.util.Optional<Reminder> findByIdForUpdate(@Param("id") UUID id);
    List<Reminder> findAllByTaskIdAndRecurringTemplateTrue(UUID taskId);
    List<Reminder> findAllByEventIdAndRecurringTemplateTrue(UUID eventId);
    List<Reminder> findAllBySourceReminderId(UUID sourceReminderId);
}
