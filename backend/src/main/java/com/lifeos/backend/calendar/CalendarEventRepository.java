package com.lifeos.backend.calendar;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CalendarEventRepository extends JpaRepository<CalendarEvent, UUID> {
    Optional<CalendarEvent> findByIdAndUserId(UUID id, UUID userId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from CalendarEvent e where e.id = :id and e.user.id = :userId")
    Optional<CalendarEvent> findByIdAndUserIdForUpdate(@Param("id") UUID id, @Param("userId") UUID userId);
    List<CalendarEvent> findAllByUserIdOrderByStartAtAsc(UUID userId);
    List<CalendarEvent> findAllByUserIdAndStartAtGreaterThanEqualAndStartAtLessThanOrderByStartAtAsc(UUID userId, Instant from, Instant to);
    List<CalendarEvent> findTop10ByUserIdAndStatusAndStartAtGreaterThanEqualOrderByStartAtAsc(UUID userId, EventStatus status, Instant from);
    List<CalendarEvent> findTop5ByUserIdAndEventTypeAndStatusAndStartAtGreaterThanEqualOrderByStartAtAsc(
            UUID userId, EventType eventType, EventStatus status, Instant from);
    boolean existsByRecurrenceRuleIdAndRecurrenceOccurrenceAt(UUID recurrenceRuleId, Instant recurrenceOccurrenceAt);
    List<CalendarEvent> findAllByRecurrenceRuleIdAndRecurrenceOccurrenceAtGreaterThanEqualAndRecurrenceExceptionFalse(UUID recurrenceRuleId, Instant from);
    @Query("select (count(e) > 0) from CalendarEvent e where e.user.id = :userId and e.status = :status " +
            "and e.startAt < :endAt and e.endAt > :startAt and (:excludeId is null or e.id <> :excludeId)")
    boolean existsOverlap(@Param("userId") UUID userId, @Param("status") EventStatus status,
                          @Param("startAt") Instant startAt, @Param("endAt") Instant endAt,
                          @Param("excludeId") UUID excludeId);
}
