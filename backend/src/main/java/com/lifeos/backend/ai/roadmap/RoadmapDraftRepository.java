package com.lifeos.backend.ai.roadmap;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;

public interface RoadmapDraftRepository extends JpaRepository<RoadmapDraft, UUID> {
    List<RoadmapDraft> findAllByUserIdOrderByUpdatedAtDesc(UUID userId);
    Optional<RoadmapDraft> findByIdAndUserId(UUID id, UUID userId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from RoadmapDraft d where d.id = :id and d.user.id = :userId")
    Optional<RoadmapDraft> findOwnedForUpdate(@Param("id") UUID id, @Param("userId") UUID userId);
}
